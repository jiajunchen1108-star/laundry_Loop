// Handles navigation and native storage requests from the bundled demo.
import Foundation
import WebKit

@MainActor
final class OfflineWebContent: NSObject, WKNavigationDelegate, WKScriptMessageHandlerWithReply {
    private let assets: URL
    private let storage: URL
    private let onOpenLive: (Bool) -> Void
    private let onTonePreview: (String, String) -> Void

    init(assets: URL, storage: URL, onOpenLive: @escaping (Bool) -> Void, onTonePreview: @escaping (String, String) -> Void) {
        self.assets = assets.resolvingSymlinksInPath().standardizedFileURL
        self.storage = storage
        self.onOpenLive = onOpenLive
        self.onTonePreview = onTonePreview
    }

    func makeWebView() -> WKWebView {
        let configuration = WKWebViewConfiguration()
        configuration.websiteDataStore = .nonPersistent()
        configuration.userContentController.addScriptMessageHandler(self, contentWorld: .page, name: "offlineStorage")
        let webView = WKWebView(frame: .zero, configuration: configuration)
        webView.navigationDelegate = self
        return webView
    }

    func load(in webView: WKWebView) {
        webView.loadFileURL(assets.appendingPathComponent("index.html"), allowingReadAccessTo: assets)
    }

    func webView(
        _ webView: WKWebView,
        decidePolicyFor navigationAction: WKNavigationAction,
        decisionHandler: @escaping (WKNavigationActionPolicy) -> Void
    ) {
        decisionHandler(isBundledFile(navigationAction.request.url) ? .allow : .cancel)
    }

    func userContentController(
        _ userContentController: WKUserContentController,
        didReceive message: WKScriptMessage,
        replyHandler: @escaping (Any?, String?) -> Void
    ) {
        guard message.frameInfo.isMainFrame, isBundledFile(message.frameInfo.request.url),
              let request = message.body as? [String: Any], let action = request["action"] as? String else {
            replyHandler(nil, "Invalid offline storage request")
            return
        }

        if action == "openLive" {
            onOpenLive(request["language"] as? String == "en")
            replyHandler(true, nil)
            return
        }
        if action == "previewTone" {
            guard let top = request["top"] as? String, let bottom = request["bottom"] as? String,
                  Self.rgbValue(top) != nil, Self.rgbValue(bottom) != nil else {
                replyHandler(nil, "Invalid offline tone preview")
                return
            }
            onTonePreview(top, bottom)
            replyHandler(true, nil)
            return
        }

        let appearance = storage.deletingPathExtension().appendingPathExtension("appearance.json")
        let frames = storage.deletingPathExtension().appendingPathExtension("frames.json")
        let target: URL
        switch action {
        case "loadTone", "saveTone": target = appearance
        case "loadFrames", "saveFrames": target = frames
        default: target = storage
        }

        do {
            switch action {
            case "load", "loadTone", "loadFrames":
                let saved = FileManager.default.fileExists(atPath: target.path)
                    ? try String(contentsOf: target, encoding: .utf8)
                    : nil
                replyHandler(saved.map { $0 as Any } ?? NSNull(), nil)
            case "save", "saveTone", "saveFrames":
                guard let json = request["data"] as? String, let data = json.data(using: .utf8),
                      action != "saveTone" || data.count <= 256,
                      action != "saveFrames" || data.count <= 1_048_576 else {
                    replyHandler(nil, "Missing offline demo data")
                    return
                }
                try FileManager.default.createDirectory(
                    at: target.deletingLastPathComponent(), withIntermediateDirectories: true
                )
                try data.write(to: target, options: .atomic)
                replyHandler(true, nil)
            default:
                replyHandler(nil, "Unknown offline storage operation")
            }
        } catch {
            replyHandler(nil, "Unable to access offline demo data")
        }
    }

    static func rgbValue(_ color: String) -> UInt32? {
        let bytes = color.utf8
        guard bytes.count == 7, bytes.first == 35 else { return nil }
        let digits = bytes.dropFirst()
        guard digits.allSatisfy({ (48...57).contains($0) || (65...70).contains($0) || (97...102).contains($0) }) else {
            return nil
        }
        return UInt32(color.dropFirst(), radix: 16)
    }

    private func isBundledFile(_ url: URL?) -> Bool {
        guard let url, url.isFileURL else { return false }
        return url.resolvingSymlinksInPath().standardizedFileURL.path.hasPrefix(assets.path + "/")
    }
}
