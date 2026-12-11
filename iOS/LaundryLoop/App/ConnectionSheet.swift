// Collects the live server address and displays connection errors.
import SwiftUI

struct ConnectionSheet: View {
    @Binding var address: String
    let english: Bool
    let connecting: Bool
    let connectionError: String?
    let connect: () -> Void
    let cancel: () -> Void

    var body: some View {
        NavigationStack {
            Form {
                Section {
                    TextField(english ? "Server address" : "服务器地址", text: $address)
                        .keyboardType(.URL)
                        .textInputAutocapitalization(.never)
                        .autocorrectionDisabled()
                        .accessibilityIdentifier("mark6-live-address")
                } footer: {
                    Text(english ? "Enter the HTTP address shown in the server terminal. On an iPhone, use the server’s Wi-Fi address." : "输入服务器终端显示的 HTTP 地址。在 iPhone 真机上，请使用服务器的 Wi-Fi 地址。")
                }
                if let connectionError {
                    Text(connectionError).foregroundStyle(Color(uiColor: EdgeColors.uiColor(0x82343B)))
                }
                Button {
                    connect()
                } label: {
                    if connecting { ProgressView() }
                    Text(english ? "Connect" : "连接")
                }
                .disabled(connecting)
            }
            .scrollContentBackground(.hidden)
            .background(Color(uiColor: EdgeColors.uiColor(0xEFF3F8)))
            .navigationTitle(english ? "Live connection" : "实时连接")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button(english ? "Cancel" : "取消") { cancel() }
                        .disabled(connecting)
                }
            }
        }
        .tint(Color(uiColor: EdgeColors.uiColor(0x425B72)))
        .preferredColorScheme(.light)
        .interactiveDismissDisabled(connecting)
    }
}
