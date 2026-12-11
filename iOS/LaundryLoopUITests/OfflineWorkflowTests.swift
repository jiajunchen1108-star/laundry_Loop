// Exercises laundry navigation, pickup scoring, persistence and live connectivity on iOS.
import XCTest

final class OfflineWorkflowTests: XCTestCase {
    override func setUpWithError() throws {
        continueAfterFailure = false
    }

    @MainActor
    func testAppearanceControlsAndLiveConnection() async throws {
        let health = URL(string: "http://127.0.0.1:8096/health")!
        let request = URLRequest(url: health, timeoutInterval: 3)
        let server = try? await URLSession.shared.data(for: request)
        let result = server?.1 as? HTTPURLResponse
        try XCTSkipUnless(result?.statusCode == 200, "Run npm start in the project folder to test the live iPhone view.")

        let app = XCUIApplication()
        app.launchArguments = ["--ui-tests", "--fixture=\(UUID())"]
        app.launch()
        let web = app
        tap(web.buttons["背景调色"])
        XCTAssertTrue(web.descendants(matching: .any)["玻璃框"].firstMatch.waitForExistence(timeout: 5))
        tap(web.buttons["关闭调色面板"])
        tap(web.buttons["取衣提醒"])
        tap(web.buttons["实时连接"])
        XCTAssertTrue(app.textFields["mark6-live-address"].waitForExistence(timeout: 8))
        tap(app.buttons["连接"])
        XCTAssertTrue(app.buttons["离线演示"].waitForExistence(timeout: 10))
        XCTAssertTrue(web.links["洗衣房"].firstMatch.waitForExistence(timeout: 10))
        tap(web.links["查看 03 号洗衣机详情"])
        XCTAssertTrue(web.staticTexts["洗衣机详情"].firstMatch.waitForExistence(timeout: 8))
        tap(web.links["返回洗衣房"])
        XCTAssertTrue(web.links["查看 03 号洗衣机详情"].firstMatch.waitForExistence(timeout: 8))
        tap(app.buttons["离线演示"])
        XCTAssertTrue(web.buttons["开始使用 · 03"].firstMatch.waitForExistence(timeout: 8))
    }

    @MainActor
    func testWasherDetailsReturnToTheirOriginAndKeepExistingActions() {
        let app = XCUIApplication()
        app.launchArguments = ["--ui-tests", "--fixture=\(UUID())"]
        app.launch()

        tap(app.links["查看 01 号洗衣机详情"])
        XCTAssertTrue(app.staticTexts["洗衣机详情"].firstMatch.waitForExistence(timeout: 8))
        tap(app.links["返回洗衣房"])
        tap(app.links["查看 01 号洗衣机详情"])
        tap(app.buttons["开始使用 · 01"])
        tap(app.buttons["开始演示"])
        XCTAssertTrue(app.staticTexts["我的洗衣"].firstMatch.waitForExistence(timeout: 8))
        tap(app.links["查看 01 号洗衣机详情"])
        XCTAssertTrue(app.staticTexts["洗衣机详情"].firstMatch.waitForExistence(timeout: 8))
        tap(app.links["返回我的洗衣"])
        tap(app.links["洗衣房"])
        XCTAssertTrue(app.links["查看 01 号洗衣机详情"].firstMatch.waitForExistence(timeout: 8))
    }

    @MainActor
    func testPageEndClearsFloatingNavigation() {
        let app = XCUIApplication()
        app.launchArguments = ["--ui-tests", "--fixture=\(UUID())"]
        app.launch()
        let navigation = app.links["洗衣记录"].firstMatch

        assertPageEnd(app.buttons["开始使用 · 03"], above: navigation, in: app, page: "洗衣房")
        tap(app.links["查看 03 号洗衣机详情"])
        assertPageEnd(app.buttons["开始使用 · 03"], above: navigation, in: app, page: "洗衣机详情")
        start("03", in: app)

        let pickup = app.buttons["我已取走衣物 · 03"]
        XCTAssertTrue(pickup.firstMatch.waitForExistence(timeout: 18))
        assertPageEnd(pickup, above: navigation, in: app, page: "我的洗衣")
        tap(pickup)

        tap(app.links["洗衣房"])
        start("01", in: app)
        tap(app.buttons["我已取走衣物 · 01"], timeout: 18)

        tap(navigation)
        let viewScore = app.buttons["查看信誉积分"]
        assertPageEnd(viewScore, above: navigation, in: app, page: "洗衣记录")
        tap(viewScore)
        assertPageEnd(app.buttons["返回洗衣记录"], above: navigation, in: app, page: "信誉积分")
    }

    @MainActor
    func testTwoWashersPickupScoringAndPersistence() {
        let app = XCUIApplication()
        app.launchArguments = ["--ui-tests", "--fixture=\(UUID())"]
        app.launch()
        let web = app
        start("01", in: web)
        tap(web.links["洗衣房"])
        start("02", in: web)
        XCTAssertTrue(web.staticTexts["01 号洗衣机"].firstMatch.waitForExistence(timeout: 8))
        XCTAssertTrue(web.staticTexts["02 号洗衣机"].firstMatch.exists)

        tap(web.buttons["我已取走衣物 · 01"], timeout: 18)
        tap(web.buttons["取衣提醒"])
        tap(web.buttons["快进 2 分钟"])
        XCTAssertTrue(web.buttons["快进 2 分钟"].firstMatch.waitForNonExistence(timeout: 8))
        app.swipeUp()
        tap(web.buttons["我已取走衣物 · 02"])
        XCTAssertTrue(web.buttons["我已取走衣物 · 02"].firstMatch.waitForNonExistence(timeout: 8))
        tap(web.links["洗衣记录"])
        XCTAssertTrue(web.staticTexts["01 号洗衣机"].firstMatch.exists)
        XCTAssertTrue(web.staticTexts["02 号洗衣机"].firstMatch.exists)
        assertScore(in: web)

        app.terminate()
        app.launch()
        tap(web.links["洗衣记录"])
        assertScore(in: web)
    }

    @MainActor
    func testLandscapeRoomActionAndPortraitReturn() {
        let device = XCUIDevice.shared
        defer { device.orientation = .portrait }
        device.orientation = .landscapeLeft

        let app = XCUIApplication()
        app.launchArguments = ["--ui-tests", "--fixture=\(UUID())"]
        app.launch()
        let web = app
        let checkIn = web.buttons["开始使用 · 01"].firstMatch
        XCTAssertTrue(checkIn.waitForExistence(timeout: 8))
        XCTAssertTrue(checkIn.isHittable)
        start("01", in: web)
        XCTAssertTrue(web.staticTexts["01 号洗衣机"].firstMatch.waitForExistence(timeout: 8))

        device.orientation = .portrait
        XCTAssertTrue(web.links["洗衣房"].firstMatch.waitForExistence(timeout: 8))
        tap(web.links["洗衣房"])
        tap(web.links["我的洗衣"])
        XCTAssertTrue(web.staticTexts["01 号洗衣机"].firstMatch.waitForExistence(timeout: 8))
    }

    @MainActor
    private func assertScore(in web: XCUIElement) {
        tap(web.links["查看信誉积分"])
        let score = web.staticTexts.matching(NSPredicate(format: "label == %@ OR label BEGINSWITH %@", "79", "79 /"))
        XCTAssertTrue(score.firstMatch.waitForExistence(timeout: 8), "Current score should be 79 after one on-time and one overdue pickup.")
    }

    @MainActor
    private func start(_ id: String, in web: XCUIElement) {
        tap(web.buttons["开始使用 · " + id])
        tap(web.buttons["开始演示"])
    }

    @MainActor
    private func assertPageEnd(_ element: XCUIElement, above navigation: XCUIElement,
                               in app: XCUIApplication, page: String) {
        let action = element.firstMatch
        XCTAssertTrue(action.waitForExistence(timeout: 8), page)
        app.swipeUp()
        app.swipeUp()
        XCTAssertTrue(action.isHittable, page)
        XCTAssertGreaterThanOrEqual(navigation.frame.minY - action.frame.maxY, 12, page)
    }

    @MainActor
    private func tap(_ element: XCUIElement, timeout: TimeInterval = 8) {
        let match = element.firstMatch
        guard match.waitForExistence(timeout: timeout) else {
            XCTFail("Missing element: \(element)\n\(XCUIApplication().debugDescription)")
            return
        }
        match.tap()
    }
}
