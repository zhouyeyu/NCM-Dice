// Standalone test harness. This never calls Player.launch().
import Foundation

@main struct Smoke {
  static func main() async throws {
    let args = CommandLine.arguments
    try Player.verify()
    let source = try String(
      contentsOfFile: "build/云音乐骰子.app/Contents/Resources/shuffle.js", encoding: .utf8)
    let port = Int(args[1])!
    let pid = Int32(args[2])!
    guard try Player.ownsListener(pid, port), try !Player.ownsListener(getpid(), port) else {
      throw Problem("Unexpected port owner")
    }
    try await Player.connect(port: port, pid: pid, source: source)
    print("Local handshake passed")
  }
}
