// Hosts the bundled laundry demo in SwiftUI and connects it to local storage.
import SwiftUI
import WebKit

struct OfflineDemoView: UIViewRepresentable {
    let assets: URL
    let background: UIColor
    let onOpenLive: (Bool) -> Void
    let onTonePreview: (String, String) -> Void

    func makeCoordinator() -> OfflineWebContent {
        let arguments = ProcessInfo.processInfo.arguments
        var demoFile = "demo.json"
        if arguments.contains("--ui-tests") {
            let fixture = arguments.first(where: { $0.hasPrefix("--fixture=") })
                .flatMap { UUID(uuidString: String($0.dropFirst("--fixture=".count))) }
            demoFile = fixture.map { "demo-ui-tests-\($0.uuidString).json" } ?? "demo-ui-tests.json"
        }
        let storage = URL.applicationSupportDirectory
            .appendingPathComponent("LaundryLoop", isDirectory: true)
            .appendingPathComponent(demoFile)
        return OfflineWebContent(assets: assets, storage: storage, onOpenLive: onOpenLive, onTonePreview: onTonePreview)
    }

    func makeUIView(context: Context) -> WKWebView {
        let webView = context.coordinator.makeWebView()
        webView.scrollView.contentInsetAdjustmentBehavior = .never
        webView.scrollView.bounces = false
        updateUIView(webView, context: context)
        context.coordinator.load(in: webView)
        return webView
    }

    func updateUIView(_ webView: WKWebView, context: Context) {
        guard webView.backgroundColor != background else { return }
        webView.backgroundColor = background
        webView.underPageBackgroundColor = background
    }
}
