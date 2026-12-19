import AppKit
import SwiftUI

@main struct NCMDice: App {
  @NSApplicationDelegateAdaptor(Delegate.self) var delegate
  var body: some Scene {
    Window("云音乐骰子", id: "main") {
      Launcher()
    }
    .windowStyle(.hiddenTitleBar)
    .windowResizability(.contentSize)
    .commands { CommandGroup(replacing: .newItem) {} }
  }
}

final class Delegate: NSObject, NSApplicationDelegate {
  func applicationShouldTerminateAfterLastWindowClosed(_ sender: NSApplication) -> Bool { true }
  func applicationDidFinishLaunching(_ notification: Notification) {
    NSApp.activate(ignoringOtherApps: true)
  }
}

struct Launcher: View {
  @State private var busy = false
  @State private var failure: String?
  private let accent = Color(red: 0.92, green: 0.16, blue: 0.3)
  var body: some View {
    VStack(alignment: .leading, spacing: 20) {
      HStack(spacing: 10) {
        Image(nsImage: NSApp.applicationIconImage).resizable().frame(width: 78, height: 78)
        VStack(alignment: .leading, spacing: 5) {
          HStack(alignment: .firstTextBaseline, spacing: 8) {
            Text("云音乐骰子").font(.system(size: 24, weight: .bold))
            Text("NCM Dice").font(.system(size: 13, weight: .semibold, design: .rounded))
              .foregroundStyle(.secondary)
          }
          Text("为网易云音乐添加独立随机播放").foregroundStyle(.secondary)
        }
        Spacer()
      }
      VStack(alignment: .leading, spacing: 16) {
        feature("die.face.5", "五点真随机，两点不连播", "左键点击播放模式依次切换，右键直接选择。")
        Divider()
        feature("number", "重听同一串随机结果", "在「设置 → 云音乐骰子」中填写随机种子。留空使用系统随机。")
      }
      .padding(18)
      .background(.background, in: RoundedRectangle(cornerRadius: 16))
      .overlay(RoundedRectangle(cornerRadius: 16).stroke(.primary.opacity(0.07)))
      HStack {
        Image(systemName: "music.note").foregroundStyle(.secondary)
        Text("网易云音乐").fontWeight(.medium)
        Spacer()
        Text(Player.version ?? "未安装").foregroundStyle(.secondary).monospacedDigit()
      }
      VStack(spacing: 11) {
        Button {
          busy = true
          Task { @MainActor in
            do {
              try await Player.launch()
              NSApp.terminate(nil)
            } catch {
              busy = false
              failure = error.localizedDescription
              NSApp.activate(ignoringOtherApps: true)
            }
          }
        } label: {
          HStack(spacing: 8) {
            if busy {
              ProgressView().controlSize(.small)
            } else {
              Image(systemName: "die.face.5.fill")
            }
            Text(busy ? "正在加载真随机…" : "启动网易云音乐").fontWeight(.semibold)
          }.frame(maxWidth: .infinity, minHeight: 30)
        }
        .buttonStyle(.borderedProminent).controlSize(.large).tint(accent)
        .disabled(busy)
        Text("启动时会开启本机调试端口，其他本机进程可能访问播放器。完全退出网易云音乐后端口关闭。")
          .font(.callout).foregroundStyle(.secondary)
          .fixedSize(horizontal: false, vertical: true)
      }
    }
    .padding(.horizontal, 28).padding(.top, 28).padding(.bottom, 25).frame(width: 428)
    .background(
      LinearGradient(
        colors: [accent.opacity(0.075), .clear], startPoint: .topLeading, endPoint: .center)
    )
    .alert(
      "未能加载 云音乐骰子",
      isPresented: Binding(get: { failure != nil }, set: { if !$0 { failure = nil } })
    ) {
      Button("知道了", role: .cancel) {}
    } message: {
      Text(failure ?? "")
    }
  }
  private func feature(_ icon: String, _ title: String, _ detail: String) -> some View {
    HStack(alignment: .top, spacing: 12) {
      Image(systemName: icon).font(.system(size: 16, weight: .semibold))
        .foregroundStyle(accent).frame(width: 26, height: 22)
      VStack(alignment: .leading, spacing: 4) {
        Text(title).font(.system(size: 14, weight: .semibold))
        Text(detail).font(.callout).foregroundStyle(.secondary).lineSpacing(2)
          .fixedSize(horizontal: false, vertical: true)
      }
    }
  }
}
