// Switches between the offline demo and a live laundry room in the iOS app.
import SwiftUI

@main
struct LaundryLoopApp: App {
    var body: some Scene {
        WindowGroup {
            LaundryLoopRootView()
        }
    }
}

private struct LaundryLoopRootView: View {
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var edges = EdgeColors(top: 0xF5F8FB, bottom: 0xA4B6C8)
    @State private var liveURL: URL?
    @State private var liveViewID = UUID()
    @AppStorage("mark6.liveAddress") private var savedAddress = "http://127.0.0.1:8096"
    @State private var address = ""
    @State private var showingConnection = false
    @State private var connecting = false
    @State private var connectionError: String?
    @State private var english = false

    var body: some View {
        ZStack {
            if let liveURL {
                VStack(spacing: 0) {
                    HStack {
                        Button {
                            self.liveURL = nil
                        } label: {
                            Label(english ? "Offline demo" : "离线演示", systemImage: "chevron.left")
                        }
                        Spacer()
                        Button {
                            openConnection(english)
                        } label: {
                            Label(english ? "Live connection" : "实时连接", systemImage: "wifi")
                        }
                    }
                    .font(.subheadline.weight(.semibold))
                    .tint(Color(uiColor: EdgeColors.uiColor(0x425B72)))
                    .padding(.horizontal, 16)
                    .padding(.vertical, 8)
                    .background(Color(uiColor: EdgeColors.uiColor(0xF5F8FB)))
                    LiveRoomView(url: liveURL) {
                        openConnection(english)
                        connectionError = english ? "The live room is unavailable." : "暂时无法打开实时洗衣房。"
                    }
                    .id(liveViewID)
                    .ignoresSafeArea(.container, edges: .bottom)
                }
                .preferredColorScheme(.light)
                .transition(modeTransition(offset: 24))
                .zIndex(1)
            } else if let assets = Bundle.main.url(forResource: "WebApp", withExtension: nil) {
                ZStack {
                    LinearGradient(stops: [
                        .init(color: Color(uiColor: edges.topColor), location: 0.08),
                        .init(color: Color(uiColor: edges.bottomColor), location: 0.92),
                    ], startPoint: .top, endPoint: .bottom)
                    .ignoresSafeArea()
                    OfflineDemoView(assets: assets, background: edges.topColor, onOpenLive: openConnection) { top, bottom in
                        guard let top = OfflineWebContent.rgbValue(top),
                              let bottom = OfflineWebContent.rgbValue(bottom) else { return }
                        let preview = EdgeColors(top: top, bottom: bottom)
                        if preview != edges { edges = preview }
                    }
                    .ignoresSafeArea(.container, edges: .bottom)
                }
                .preferredColorScheme(edges.statusColorScheme)
                .transition(modeTransition(offset: -24))
            } else {
                Text("缺少 Laundry Loop 离线资源")
            }
        }
        .animation(reduceMotion ? nil : .timingCurve(0.23, 0.79, 0.19, 1, duration: 0.42), value: liveURL != nil)
        .sheet(isPresented: $showingConnection) {
            ConnectionSheet(address: $address, english: english, connecting: connecting,
                            connectionError: connectionError,
                            connect: { Task { await connect() } },
                            cancel: { showingConnection = false })
        }
    }

    private func modeTransition(offset: CGFloat) -> AnyTransition {
        reduceMotion ? .identity : .opacity.combined(with: .offset(x: offset))
    }
    private func openConnection(_ useEnglish: Bool) {
        english = useEnglish
        address = savedAddress
        connectionError = nil
        showingConnection = true
    }

    @MainActor
    private func connect() async {
        guard !connecting else { return }
        guard let url = LiveRoomView.localURL(address) else {
            connectionError = english ? "Enter a local HTTP address, such as http://127.0.0.1:8096." : "请输入局域网 HTTP 地址，例如 http://127.0.0.1:8096。"
            return
        }
        connectionError = nil
        connecting = true
        defer { connecting = false }
        guard let health = URL(string: "/health", relativeTo: url)?.absoluteURL else { return }
        do {
            let request = URLRequest(url: health, cachePolicy: .reloadIgnoringLocalCacheData, timeoutInterval: 5)
            let (data, response) = try await URLSession.shared.data(for: request)
            guard let http = response as? HTTPURLResponse, http.statusCode == 200, http.url == health,
                  let service = try? JSONDecoder().decode(Mark6Service.self, from: data),
                  service.app == "laundry-loop", service.mark == 6 else {
                connectionError = english ? "Couldn’t find the Laundry Loop service at this address." : "在这个地址找不到 Laundry Loop 服务。"
                return
            }
            savedAddress = url.absoluteString
            liveURL = url
            liveViewID = UUID()
            showingConnection = false
        } catch {
            connectionError = english ? "Could not connect. Check that the Laundry Loop server is running and the address is reachable." : "连接失败。请确认 Laundry Loop 服务已启动，并检查服务器地址和网络。"
        }
    }
}

private struct Mark6Service: Decodable {
    let app: String
    let mark: Int
}
