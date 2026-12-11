// Derives safe-area colors and status-bar contrast from the web theme.
import SwiftUI

struct EdgeColors: Equatable {
    let top: UInt32
    let bottom: UInt32

    var topColor: UIColor { Self.uiColor(top) }
    var bottomColor: UIColor { Self.uiColor(bottom) }

    var statusColorScheme: ColorScheme {
        let red = Self.linearComponent(top, shift: 16)
        let green = Self.linearComponent(top, shift: 8)
        let blue = Self.linearComponent(top, shift: 0)
        let luminance = red * 0.2126 + green * 0.7152 + blue * 0.0722
        return luminance > 0.179 ? .light : .dark
    }

    static func uiColor(_ rgb: UInt32) -> UIColor {
        UIColor(red: component(rgb, shift: 16), green: component(rgb, shift: 8),
                blue: component(rgb, shift: 0), alpha: 1)
    }

    private static func component(_ rgb: UInt32, shift: Int) -> CGFloat {
        CGFloat((rgb >> shift) & 255) / 255
    }

    private static func linearComponent(_ rgb: UInt32, shift: Int) -> CGFloat {
        let value = component(rgb, shift: shift)
        return value <= 0.04045 ? value / 12.92 : pow((value + 0.055) / 1.055, 2.4)
    }
}
