import AppKit
import Darwin
import Foundation
import Security

struct Problem: LocalizedError {
  let message: String
  init(_ message: String) { self.message = message }
  var errorDescription: String? { message }
}

enum Player {
  static let url = URL(fileURLWithPath: "/Applications/NeteaseMusic.app")
  static let identifier = "com.netease.163music"
  static var version: String? {
    Bundle(url: url)?.object(forInfoDictionaryKey: "CFBundleShortVersionString") as? String
  }

  static func verify() throws {
    guard let version else { throw Problem("请先将网易云音乐安装到「应用程序」。") }
    guard
      FileManager.default.fileExists(
        atPath: url.appendingPathComponent(
          "Contents/Frameworks/Chromium Embedded Framework.framework"
        ).path)
    else {
      throw Problem("网易云音乐 \(version) 缺少 Chromium 框架。请安装支持的桌面版。")
    }
    var code: SecStaticCode?
    var rule: SecRequirement?
    let requirement =
      "anchor apple generic and certificate leaf[subject.OU] = \"43B53CMF9D\" and identifier \"\(identifier)\""
    guard SecStaticCodeCreateWithPath(url as CFURL, [], &code) == errSecSuccess, let code,
      SecRequirementCreateWithString(requirement as CFString, [], &rule) == errSecSuccess,
      SecStaticCodeCheckValidity(code, [], rule) == errSecSuccess
    else {
      throw Problem("无法核验网易云音乐的官方签名，已取消启动。")
    }
  }

  @MainActor static func launch() async throws {
    guard NSRunningApplication.runningApplications(withBundleIdentifier: identifier).isEmpty else {
      throw Problem("请先用 ⌘Q 完全退出正在运行的网易云音乐，再点启动。")
    }
    try await Task.detached { try verify() }.value
    guard let script = Bundle.main.url(forResource: "shuffle", withExtension: "js") else {
      throw Problem("插件资源缺失，请重新构建 云音乐骰子。")
    }
    let source = try String(contentsOf: script, encoding: .utf8)
    let port = try freePort()
    let config = NSWorkspace.OpenConfiguration()
    config.arguments = ["--remote-debugging-address=127.0.0.1", "--remote-debugging-port=\(port)"]
    let app = try await NSWorkspace.shared.openApplication(at: url, configuration: config)
    guard app.bundleURL?.standardizedFileURL == url.standardizedFileURL else {
      throw Problem("未能确认客户端路径，已停止连接。")
    }
    do {
      try await connect(port: port, pid: app.processIdentifier, source: source)
    } catch {
      throw Problem("\(error.localizedDescription)\n请用 ⌘Q 退出网易云音乐以关闭调试端口。")
    }
  }

  static func freePort() throws -> Int {
    let fd = socket(AF_INET, SOCK_STREAM, 0)
    guard fd >= 0 else { throw Problem("无法创建本机套接字。") }
    defer { close(fd) }
    var address = sockaddr_in()
    address.sin_len = UInt8(MemoryLayout<sockaddr_in>.size)
    address.sin_family = sa_family_t(AF_INET)
    address.sin_addr.s_addr = inet_addr("127.0.0.1")
    var size = socklen_t(address.sin_len)
    let ok = withUnsafeMutablePointer(to: &address) { pointer in
      pointer.withMemoryRebound(to: sockaddr.self, capacity: 1) {
        bind(fd, $0, size) == 0 && getsockname(fd, $0, &size) == 0
      }
    }
    guard ok else { throw Problem("没有可用的本机端口。") }
    return Int(UInt16(bigEndian: address.sin_port))
  }

  static func ownsListener(_ pid: pid_t, _ port: Int) throws -> Bool {
    let process = Process()
    let pipe = Pipe()
    process.executableURL = URL(fileURLWithPath: "/usr/sbin/lsof")
    process.arguments = ["-nP", "-a", "-p", String(pid), "-iTCP:\(port)", "-sTCP:LISTEN", "-Fn"]
    process.standardOutput = pipe
    process.standardError = FileHandle.nullDevice
    try process.run()
    let result = String(decoding: pipe.fileHandleForReading.readDataToEndOfFile(), as: UTF8.self)
    process.waitUntilExit()
    let addresses = result.split(separator: "\n").filter { $0.hasPrefix("n") }
    if addresses.isEmpty { return false }
    guard addresses.allSatisfy({ $0 == "n127.0.0.1:\(port)" }) else {
      throw Problem("调试端口未限定在本机，已拒绝加载。")
    }
    return true
  }

  struct Target: Decodable {
    let type: String
    let url: String
    let webSocketDebuggerUrl: URL?
  }

  static func connect(port: Int, pid: pid_t, source: String) async throws {
    let config = URLSessionConfiguration.ephemeral
    config.connectionProxyDictionary = [:]
    config.timeoutIntervalForRequest = 2
    config.httpShouldSetCookies = false
    let session = URLSession(configuration: config)
    defer { session.invalidateAndCancel() }
    let list = URL(string: "http://127.0.0.1:\(port)/json/list")!
    let deadline = Date().addingTimeInterval(22)
    while Date() < deadline {
      try await Task.sleep(nanoseconds: 220_000_000)
      guard try ownsListener(pid, port),
        let (data, _) = try? await session.data(from: list),
        let targets = try? JSONDecoder().decode([Target].self, from: data)
      else { continue }
      for target in targets {
        guard target.type == "page", let page = URL(string: target.url),
          page.scheme == "orpheus", page.host == "orpheus", page.path == "/app.html",
          let url = target.webSocketDebuggerUrl, url.scheme == "ws",
          url.host == "127.0.0.1", url.port == port, url.path.hasPrefix("/devtools/page/")
        else { continue }
        let ws = session.webSocketTask(with: url)
        ws.resume()
        let watchdog = Task {
          try await Task.sleep(nanoseconds: 30_000_000_000)
          ws.cancel(with: .goingAway, reason: nil)
        }
        defer {
          watchdog.cancel()
          ws.cancel(with: .normalClosure, reason: nil)
        }
        try await DevTools(socket: ws).install(source)
        return
      }
    }
    throw Problem("未找到网易云主播放器。当前版本可能不支持本机调试。")
  }
}

final class DevTools {
  let socket: URLSessionWebSocketTask
  var sequence = 0
  init(socket: URLSessionWebSocketTask) { self.socket = socket }

  @discardableResult func command(_ method: String, _ params: [String: Any] = [:]) async throws
    -> [String: Any]
  {
    sequence += 1
    let data = try JSONSerialization.data(withJSONObject: [
      "id": sequence, "method": method, "params": params,
    ])
    try await socket.send(.string(String(decoding: data, as: UTF8.self)))
    while true {
      let response = try await socket.receive()
      let body: Data
      switch response {
      case .data(let value): body = value
      case .string(let value): body = Data(value.utf8)
      @unknown default: continue
      }
      guard let json = try JSONSerialization.jsonObject(with: body) as? [String: Any],
        json["id"] as? Int == sequence
      else { continue }
      guard let result = json["result"] as? [String: Any], result["exceptionDetails"] == nil else {
        throw Problem("播放器无法执行 \(method)。")
      }
      return result
    }
  }

  func phase() async throws -> String {
    let response = try await command(
      "Runtime.evaluate",
      [
        "expression": "window.__ncmDice?.phase || 'loading'", "returnByValue": true,
      ])
    return (response["result"] as? [String: Any])?["value"] as? String ?? "loading"
  }

  func install(_ script: String) async throws {
    try await command("Page.addScriptToEvaluateOnNewDocument", ["source": script])
    try await command("Runtime.evaluate", ["expression": script])
    var reloaded = false
    for step in 0..<100 {
      try await Task.sleep(nanoseconds: 240_000_000)
      guard let state = try? await phase() else { continue }
      if state == "ready" { return }
      if state == "unsupported" || state == "noStore" {
        throw Problem("未识别播放器接口，已保留原版选歌方式。")
      }
      if !reloaded && (state == "late" || (step > 14 && state == "waiting")) {
        try await command("Page.reload")
        reloaded = true
      }
    }
    throw Problem("尚未检测到真随机按钮，请检查网易云版本和加载状态。")
  }
}
