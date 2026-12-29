import SafariServices
import UIKit
import WebKit

@main
final class AppDelegate: UIResponder, UIApplicationDelegate {
    var window: UIWindow?

    func application(_ application: UIApplication,
                     didFinishLaunchingWithOptions options: [UIApplication.LaunchOptionsKey: Any]?) -> Bool {
        let window = UIWindow(frame: UIScreen.main.bounds)
        window.rootViewController = BrowserViewController()
        window.makeKeyAndVisible()
        self.window = window
        return true
    }
}

/// Instagram's website, full screen, with just-following.user.js running in it.
/// The app itself reads and stores nothing: the login lives in the web view, as in Safari.
final class BrowserViewController: UIViewController {
    private static let home = URL(string: "https://www.instagram.com/?variant=following")!
    /// Pages that belong inside the app. Anything else opens in a Safari sheet.
    private static let insideHosts = ["instagram.com", "facebook.com", "meta.com"]

    // The script gets its own JavaScript world, as it does in Safari's extensions,
    // so Instagram's code and ours cannot trip over each other.
    private let world = WKContentWorld.world(name: "JustFollowing")
    private var webView: WKWebView!
    private var urlWatch: NSKeyValueObservation?
    private let refresher = UIRefreshControl()
    private let offline = UIStackView()
    private var inStory = false {
        didSet {
            guard inStory != oldValue else { return }
            view.backgroundColor = inStory ? .black : UIColor(named: "Background")
            setNeedsStatusBarAppearanceUpdate()
        }
    }

    override var preferredStatusBarStyle: UIStatusBarStyle { inStory ? .lightContent : .default }

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = UIColor(named: "Background")
        makeWebView()
        makeOfflineNotice()
        load(Self.startURL)
        #if DEBUG
        report()
        #endif
    }

    private func load(_ url: URL) {
        offline.isHidden = true
        webView.load(URLRequest(url: url))
    }

    private func makeWebView() {
        let configuration = WKWebViewConfiguration()
        configuration.allowsInlineMediaPlayback = true // videos play in place, not in a player on top
        configuration.mediaTypesRequiringUserActionForPlayback = [] // so stories lead on by themselves
        configuration.applicationNameForUserAgent = "Version/18.5 Mobile/15E148 Safari/604.1" // the full mobile site
        guard let file = Bundle.main.url(forResource: "just-following.user", withExtension: "js"),
              let script = try? String(contentsOf: file, encoding: .utf8) else {
            fatalError("just-following.user.js is missing from the app")
        }
        configuration.userContentController.addUserScript(WKUserScript(
            source: "if (location.hostname === 'www.instagram.com') {\n\(script)\n}",
            injectionTime: .atDocumentStart, forMainFrameOnly: true, in: world))

        webView = WKWebView(frame: .zero, configuration: configuration)
        webView.navigationDelegate = self
        webView.uiDelegate = self
        webView.allowsBackForwardNavigationGestures = true
        webView.allowsLinkPreview = false
        webView.isOpaque = false // no white flash before the first page
        webView.backgroundColor = .clear
        webView.scrollView.backgroundColor = .clear
        webView.scrollView.contentInsetAdjustmentBehavior = .never // the page handles the home bar itself
        webView.translatesAutoresizingMaskIntoConstraints = false
        view.addSubview(webView)
        NSLayoutConstraint.activate([
            webView.topAnchor.constraint(equalTo: view.safeAreaLayoutGuide.topAnchor),
            webView.bottomAnchor.constraint(equalTo: view.bottomAnchor),
            webView.leadingAnchor.constraint(equalTo: view.leadingAnchor),
            webView.trailingAnchor.constraint(equalTo: view.trailingAnchor),
        ])

        refresher.addTarget(self, action: #selector(refresh), for: .valueChanged)
        urlWatch = webView.observe(\.url, options: [.initial, .new]) { [weak self] webView, _ in
            DispatchQueue.main.async { self?.pageChanged(to: webView.url) }
        }
    }

    private func pageChanged(to url: URL?) {
        let path = url?.path ?? ""
        inStory = path.hasPrefix("/stories/")
        // Pull to refresh belongs to the feed only: elsewhere it would lose a chat or a story.
        webView.scrollView.refreshControl = path == "/" ? refresher : nil
    }

    @objc private func refresh() { webView.reload() }

    // MARK: No connection

    private func makeOfflineNotice() {
        let label = UILabel()
        label.text = "Can’t reach Instagram"
        label.font = .preferredFont(forTextStyle: .headline)
        let button = UIButton(configuration: .bordered(), primaryAction: UIAction(title: "Try again") { [weak self] _ in
            guard let self else { return }
            self.load(self.webView.url ?? Self.home)
        })
        offline.axis = .vertical
        offline.alignment = .center
        offline.spacing = 16
        offline.isHidden = true
        offline.addArrangedSubview(label)
        offline.addArrangedSubview(button)
        offline.translatesAutoresizingMaskIntoConstraints = false
        view.addSubview(offline)
        NSLayoutConstraint.activate([
            offline.centerXAnchor.constraint(equalTo: view.centerXAnchor),
            offline.centerYAnchor.constraint(equalTo: view.centerYAnchor),
        ])
    }

    private func failed(_ error: Error) {
        refresher.endRefreshing()
        let code = (error as NSError).code
        // Being redirected, or a link we opened elsewhere, also ends up here.
        if code == NSURLErrorCancelled || (error as NSError).domain == "WebKitErrorDomain" { return }
        offline.isHidden = false
        view.bringSubviewToFront(offline)
    }

    // MARK: Checks on the build machine

    private static var startURL: URL {
        #if DEBUG
        if let start = ProcessInfo.processInfo.environment["JF_START"], let url = URL(string: start) { return url }
        #endif
        return home
    }

    #if DEBUG
    private func report(after waited: Int = 5) {
        guard ProcessInfo.processInfo.environment["JF_START"] != nil else { return }
        DispatchQueue.main.asyncAfter(deadline: .now() + 5) { [weak self] in
            guard let self else { return }
            let question = """
            JSON.stringify({ path: location.pathname + location.search, script: document.documentElement.dataset.jfPage || null,
              reelsTabs: [...document.querySelectorAll('a[href="/reels/"]')].map((a) => a.getClientRects().length),
              styles: [...document.styleSheets].length, bottom: innerHeight, agent: navigator.userAgent,
              text: (document.body?.innerText || '').slice(0, 160) })
            """
            self.webView.evaluateJavaScript(question, in: nil, in: self.world) { result in
                let ready = (try? result.get() as? String)?.contains("\"script\":\"") == true
                if !ready || waited < 15, waited < 100 { return self.report(after: waited + 5) } // give the page time to fill in
                print("JF-CHECK \(result)")
                fflush(stdout)
            }
        }
    }
    #endif
}

extension BrowserViewController: WKNavigationDelegate, WKUIDelegate {
    private func isInside(_ url: URL) -> Bool {
        guard let host = url.host?.lowercased(), host != "l.instagram.com" else { return false }
        return Self.insideHosts.contains { host == $0 || host.hasSuffix("." + $0) }
    }

    private func openOutside(_ url: URL) {
        switch url.scheme?.lowercased() {
        case "http", "https":
            if url.host?.hasSuffix("apps.apple.com") == true { return } // "Get the app"
            present(SFSafariViewController(url: url), animated: true)
        case "mailto", "tel", "sms":
            UIApplication.shared.open(url)
        default:
            break // instagram:// and the like, which would open the real app
        }
    }

    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction,
                 decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        guard let url = action.request.url, action.targetFrame?.isMainFrame != false else { return decisionHandler(.allow) }
        if url.scheme == "about" || url.scheme == "blob" || isInside(url) { return decisionHandler(.allow) }
        decisionHandler(.cancel)
        openOutside(url)
    }

    /// Links that want a new tab.
    func webView(_ webView: WKWebView, createWebViewWith configuration: WKWebViewConfiguration,
                 for action: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
        if let url = action.request.url {
            if isInside(url) { webView.load(action.request) } else { openOutside(url) }
        }
        return nil
    }

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) { refresher.endRefreshing() }
    func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: Error) { failed(error) }
    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) { failed(error) }

    /// iOS reclaims memory from web pages in the background; without this the app would come back blank.
    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) { webView.reload() }

    func webView(_ webView: WKWebView, requestMediaCapturePermissionFor origin: WKSecurityOrigin, initiatedByFrame frame: WKFrameInfo,
                 type: WKMediaCaptureType, decisionHandler: @escaping (WKPermissionDecision) -> Void) {
        decisionHandler(origin.host == "www.instagram.com" ? .prompt : .deny)
    }

    func webView(_ webView: WKWebView, runJavaScriptAlertPanelWithMessage message: String, initiatedByFrame frame: WKFrameInfo,
                 completionHandler: @escaping () -> Void) {
        let alert = UIAlertController(title: nil, message: message, preferredStyle: .alert)
        alert.addAction(UIAlertAction(title: "OK", style: .default) { _ in completionHandler() })
        present(alert, animated: true)
    }

    func webView(_ webView: WKWebView, runJavaScriptConfirmPanelWithMessage message: String, initiatedByFrame frame: WKFrameInfo,
                 completionHandler: @escaping (Bool) -> Void) {
        let alert = UIAlertController(title: nil, message: message, preferredStyle: .alert)
        alert.addAction(UIAlertAction(title: "Cancel", style: .cancel) { _ in completionHandler(false) })
        alert.addAction(UIAlertAction(title: "OK", style: .default) { _ in completionHandler(true) })
        present(alert, animated: true)
    }
}
