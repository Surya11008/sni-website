package `in`.org.sni.app

import android.annotation.SuppressLint
import android.app.Activity
import android.app.Dialog
import android.content.Intent
import android.content.res.ColorStateList
import android.graphics.Color
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Message
import android.view.Gravity
import android.view.View
import android.view.ViewGroup
import android.view.WindowManager
import android.webkit.CookieManager
import android.webkit.JavascriptInterface
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Button
import android.widget.FrameLayout
import android.widget.LinearLayout
import android.widget.ProgressBar
import android.widget.TextView
import android.widget.Toast
import androidx.activity.ComponentActivity
import androidx.activity.OnBackPressedCallback
import androidx.activity.result.contract.ActivityResultContracts
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat

class MainActivity : ComponentActivity() {

  companion object {
    private const val START_URL = "https://sni.org.in/"
    private const val NAVY_BG = "#071B3B"
    private const val GOLD_ACCENT = "#F4B942"
  }

  private lateinit var rootContainer: FrameLayout
  private lateinit var webView: WebView
  private lateinit var progressBar: ProgressBar
  private lateinit var offlineOverlay: LinearLayout

  private var fileUploadCallback: ValueCallback<Array<Uri>>? = null
  private var popupDialog: Dialog? = null
  private var lastMainFrameFailed = false
  @Volatile
  private var isAdminSession = false

  private fun applyScreenProtectionFlag() {
    runOnUiThread {
      if (isAdminSession) {
        window.clearFlags(WindowManager.LayoutParams.FLAG_SECURE)
        popupDialog?.window?.clearFlags(WindowManager.LayoutParams.FLAG_SECURE)
      } else {
        window.setFlags(
          WindowManager.LayoutParams.FLAG_SECURE,
          WindowManager.LayoutParams.FLAG_SECURE
        )
        popupDialog?.window?.setFlags(
          WindowManager.LayoutParams.FLAG_SECURE,
          WindowManager.LayoutParams.FLAG_SECURE
        )
      }
    }
  }

  private inner class NativeProtectionBridge {
    @JavascriptInterface
    fun setAdmin(admin: Boolean) {
      isAdminSession = admin
      applyScreenProtectionFlag()
    }
  }

  private val screenCaptureCallback: Any? =
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
      Activity.ScreenCaptureCallback {
        if (!isAdminSession) {
          Toast.makeText(
            this,
            "PROHIBITED — Screenshots & screen recording are not allowed on SNI.",
            Toast.LENGTH_LONG
          ).show()
        }
      }
    } else {
      null
    }

  private val fileChooserLauncher =
    registerForActivityResult(ActivityResultContracts.StartActivityForResult()) { result ->
      val callback = fileUploadCallback
      fileUploadCallback = null
      if (callback == null) return@registerForActivityResult

      val data = result.data
      val uris: Array<Uri>? =
        if (result.resultCode == Activity.RESULT_OK && data != null) {
          val clipData = data.clipData
          if (clipData != null && clipData.itemCount > 0) {
            Array(clipData.itemCount) { idx -> clipData.getItemAt(idx).uri }
          } else {
            data.data?.let { arrayOf(it) }
          }
        } else {
          null
        }
      callback.onReceiveValue(uris)
    }

  @SuppressLint("SetJavaScriptEnabled")
  override fun onCreate(savedInstanceState: Bundle?) {
    // Enforce hard OS-level screenshot, screen recording, and recent-app thumbnail blocking
    window.setFlags(
      WindowManager.LayoutParams.FLAG_SECURE,
      WindowManager.LayoutParams.FLAG_SECURE
    )

    super.onCreate(savedInstanceState)

    WindowCompat.setDecorFitsSystemWindows(window, false)
    WindowCompat.getInsetsController(window, window.decorView).apply {
      isAppearanceLightStatusBars = false
      isAppearanceLightNavigationBars = false
    }

    buildUi()
    setContentView(rootContainer)
    configureWebView(webView)
    setupBackNavigation()

    val initialUrl = extractSafeSniUrl(intent) ?: START_URL
    webView.loadUrl(initialUrl)
  }

  override fun onStart() {
    super.onStart()
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
      val cb = screenCaptureCallback as? Activity.ScreenCaptureCallback
      if (cb != null) {
        try {
          registerScreenCaptureCallback(mainExecutor, cb)
        } catch (_: SecurityException) {
          // FLAG_SECURE remains active regardless
        }
      }
    }
  }

  override fun onStop() {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
      val cb = screenCaptureCallback as? Activity.ScreenCaptureCallback
      if (cb != null) {
        try {
          unregisterScreenCaptureCallback(cb)
        } catch (_: Exception) {
          // ignore
        }
      }
    }
    super.onStop()
  }

  override fun onResume() {
    super.onResume()
    applyScreenProtectionFlag()
    webView.onResume()
  }

  override fun onPause() {
    CookieManager.getInstance().flush()
    webView.onPause()
    super.onPause()
  }

  override fun onNewIntent(intent: Intent) {
    super.onNewIntent(intent)
    setIntent(intent)
    val deepUrl = extractSafeSniUrl(intent)
    if (deepUrl != null) {
      webView.loadUrl(deepUrl)
    }
  }

  override fun onDestroy() {
    popupDialog?.dismiss()
    popupDialog = null
    webView.destroy()
    super.onDestroy()
  }

  private fun buildUi() {
    val navyColor = Color.parseColor(NAVY_BG)
    val goldColor = Color.parseColor(GOLD_ACCENT)

    rootContainer = FrameLayout(this).apply {
      setBackgroundColor(navyColor)
      layoutParams = ViewGroup.LayoutParams(
        ViewGroup.LayoutParams.MATCH_PARENT,
        ViewGroup.LayoutParams.MATCH_PARENT
      )
    }

    ViewCompat.setOnApplyWindowInsetsListener(rootContainer) { view, insets ->
      val bars = insets.getInsets(
        WindowInsetsCompat.Type.systemBars() or
          WindowInsetsCompat.Type.displayCutout() or
          WindowInsetsCompat.Type.ime()
      )
      view.setPadding(bars.left, bars.top, bars.right, bars.bottom)
      insets
    }

    webView = WebView(this).apply {
      setBackgroundColor(Color.WHITE)
      layoutParams = FrameLayout.LayoutParams(
        FrameLayout.LayoutParams.MATCH_PARENT,
        FrameLayout.LayoutParams.MATCH_PARENT
      )
    }
    rootContainer.addView(webView)

    progressBar = ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal).apply {
      max = 100
      progress = 0
      progressTintList = ColorStateList.valueOf(goldColor)
      progressBackgroundTintList = ColorStateList.valueOf(Color.TRANSPARENT)
      visibility = View.GONE
      layoutParams = FrameLayout.LayoutParams(
        FrameLayout.LayoutParams.MATCH_PARENT,
        (3 * resources.displayMetrics.density).toInt().coerceAtLeast(4),
        Gravity.TOP
      )
    }
    rootContainer.addView(progressBar)

    offlineOverlay = LinearLayout(this).apply {
      orientation = LinearLayout.VERTICAL
      gravity = Gravity.CENTER
      setBackgroundColor(navyColor)
      val pad = (28 * resources.displayMetrics.density).toInt()
      setPadding(pad, pad, pad, pad)
      visibility = View.GONE
      layoutParams = FrameLayout.LayoutParams(
        FrameLayout.LayoutParams.MATCH_PARENT,
        FrameLayout.LayoutParams.MATCH_PARENT
      )

      val titleView = TextView(context).apply {
        text = "Unable to Connect to SNI"
        setTextColor(Color.WHITE)
        textSize = 20f
        gravity = Gravity.CENTER
        setPadding(0, 0, 0, (10 * resources.displayMetrics.density).toInt())
      }
      addView(titleView)

      val subtitleView = TextView(context).apply {
        text = "Please check your internet connection and tap Retry to load SNI securely."
        setTextColor(Color.parseColor("#CBD5E1"))
        textSize = 14f
        gravity = Gravity.CENTER
        setPadding(0, 0, 0, (22 * resources.displayMetrics.density).toInt())
      }
      addView(subtitleView)

      val retryBtn = Button(context).apply {
        text = "Retry Connection"
        setBackgroundColor(goldColor)
        setTextColor(navyColor)
        val btnPadH = (24 * resources.displayMetrics.density).toInt()
        val btnPadV = (12 * resources.displayMetrics.density).toInt()
        setPadding(btnPadH, btnPadV, btnPadH, btnPadV)
        setOnClickListener {
          visibility = View.GONE
          lastMainFrameFailed = false
          webView.reload()
        }
      }
      addView(retryBtn)
    }
    rootContainer.addView(offlineOverlay)
  }

  @SuppressLint("SetJavaScriptEnabled")
  private fun configureWebView(targetWebView: WebView) {
    val cookieManager = CookieManager.getInstance()
    cookieManager.setAcceptCookie(true)
    cookieManager.setAcceptThirdPartyCookies(targetWebView, true)

    targetWebView.settings.apply {
      javaScriptEnabled = true
      domStorageEnabled = true
      allowContentAccess = true
      allowFileAccess = false
      useWideViewPort = true
      loadWithOverviewMode = true
      setSupportZoom(true)
      builtInZoomControls = true
      displayZoomControls = false
      mediaPlaybackRequiresUserGesture = false
      setSupportMultipleWindows(true)
      javaScriptCanOpenWindowsAutomatically = true
      mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
      userAgentString = userAgentString.replace("; wv)", ")") + " SNIAndroidApp/1.0"
    }

    // Expose native bridge so WebView can lift FLAG_SECURE & prohibition for admin login
    targetWebView.addJavascriptInterface(NativeProtectionBridge(), "SniNativeBridge")

    // Block long-press context menu & native image/link save popups for non-admins
    targetWebView.setOnLongClickListener {
      if (isAdminSession) return@setOnLongClickListener false
      val hit = targetWebView.hitTestResult
      val type = hit.type
      type == WebView.HitTestResult.IMAGE_TYPE ||
        type == WebView.HitTestResult.SRC_IMAGE_ANCHOR_TYPE ||
        type == WebView.HitTestResult.SRC_ANCHOR_TYPE
    }

    targetWebView.setDownloadListener { url, _, _, _, _ ->
      if (!isAdminSession && !url.isNullOrBlank() && url.startsWith("https://")) {
        Toast.makeText(
          this,
          "PROHIBITED — Downloading protected content is restricted on SNI.",
          Toast.LENGTH_SHORT
        ).show()
      }
    }

    targetWebView.webViewClient = object : WebViewClient() {
      override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
        val uri = request.url ?: return false
        val scheme = uri.scheme?.lowercase() ?: ""

        if (scheme != "http" && scheme != "https") {
          openExternalUri(uri)
          return true
        }

        if (!request.isForMainFrame) {
          return false
        }

        return if (isInAppAllowedHost(uri.host)) {
          false
        } else {
          openExternalUri(uri)
          true
        }
      }

      override fun onPageFinished(view: WebView, url: String?) {
        super.onPageFinished(view, url)
        CookieManager.getInstance().flush()
        if (!lastMainFrameFailed) {
          offlineOverlay.visibility = View.GONE
        }
      }

      override fun onReceivedError(
        view: WebView,
        request: WebResourceRequest,
        error: WebResourceError
      ) {
        super.onReceivedError(view, request, error)
        if (request.isForMainFrame) {
          lastMainFrameFailed = true
          offlineOverlay.visibility = View.VISIBLE
        }
      }
    }

    targetWebView.webChromeClient = object : WebChromeClient() {
      override fun onProgressChanged(view: WebView, newProgress: Int) {
        if (newProgress in 1..99) {
          progressBar.visibility = View.VISIBLE
          progressBar.progress = newProgress
        } else {
          progressBar.visibility = View.GONE
          lastMainFrameFailed = false
        }
      }

      override fun onShowFileChooser(
        webView: WebView,
        filePathCallback: ValueCallback<Array<Uri>>,
        fileChooserParams: FileChooserParams
      ): Boolean {
        fileUploadCallback?.onReceiveValue(null)
        fileUploadCallback = filePathCallback
        return try {
          val intent = fileChooserParams.createIntent()
          fileChooserLauncher.launch(intent)
          true
        } catch (_: Exception) {
          fileUploadCallback = null
          false
        }
      }

      override fun onCreateWindow(
        view: WebView,
        isDialog: Boolean,
        isUserGesture: Boolean,
        resultMsg: Message?
      ): Boolean {
        val childWebView = WebView(this@MainActivity).apply {
          settings.javaScriptEnabled = true
          settings.domStorageEnabled = true
          settings.javaScriptCanOpenWindowsAutomatically = true
          settings.setSupportMultipleWindows(true)
          settings.userAgentString =
            settings.userAgentString.replace("; wv)", ")") + " SNIAndroidApp/1.0"
        }
        CookieManager.getInstance().setAcceptThirdPartyCookies(childWebView, true)

        val dialog = Dialog(this@MainActivity, android.R.style.Theme_Material_Light_NoActionBar).apply {
          if (!isAdminSession) {
            window?.setFlags(
              WindowManager.LayoutParams.FLAG_SECURE,
              WindowManager.LayoutParams.FLAG_SECURE
            )
          }
          setContentView(childWebView)
          setOnDismissListener {
            childWebView.destroy()
            if (popupDialog === this) popupDialog = null
          }
        }
        popupDialog?.dismiss()
        popupDialog = dialog

        childWebView.webViewClient = object : WebViewClient() {
          override fun shouldOverrideUrlLoading(v: WebView, req: WebResourceRequest): Boolean {
            val uri = req.url ?: return false
            val scheme = uri.scheme?.lowercase() ?: ""
            if (scheme != "http" && scheme != "https") {
              openExternalUri(uri)
              dialog.dismiss()
              return true
            }
            if (req.isForMainFrame && !isInAppAllowedHost(uri.host)) {
              openExternalUri(uri)
              dialog.dismiss()
              return true
            }
            return false
          }
        }

        childWebView.webChromeClient = object : WebChromeClient() {
          override fun onCloseWindow(window: WebView?) {
            dialog.dismiss()
          }
        }

        dialog.show()
        val transport = resultMsg?.obj as? WebView.WebViewTransport ?: return false
        transport.webView = childWebView
        resultMsg.sendToTarget()
        return true
      }
    }
  }

  private fun setupBackNavigation() {
    onBackPressedDispatcher.addCallback(
      this,
      object : OnBackPressedCallback(true) {
        override fun handleOnBackPressed() {
          val dlg = popupDialog
          if (dlg != null && dlg.isShowing) {
            dlg.dismiss()
            return
          }
          if (webView.canGoBack()) {
            webView.goBack()
          } else {
            isEnabled = false
            onBackPressedDispatcher.onBackPressed()
          }
        }
      }
    )
  }

  private fun isInAppAllowedHost(host: String?): Boolean {
    val h = host?.lowercase() ?: return false
    return h == "sni.org.in" ||
      h.endsWith(".sni.org.in") ||
      h.endsWith(".firebaseapp.com") ||
      h.endsWith(".web.app") ||
      h == "accounts.google.com" ||
      h == "apis.google.com" ||
      h.endsWith(".googleusercontent.com")
  }

  private fun extractSafeSniUrl(intent: Intent?): String? {
    val data = intent?.data ?: return null
    val host = data.host?.lowercase() ?: return null
    if (data.scheme.equals("https", ignoreCase = true) && (host == "sni.org.in" || host.endsWith(".sni.org.in"))) {
      return data.toString()
    }
    return null
  }

  private fun openExternalUri(uri: Uri) {
    try {
      startActivity(Intent(Intent.ACTION_VIEW, uri))
    } catch (_: Exception) {
      Toast.makeText(this, "No app found to open this link.", Toast.LENGTH_SHORT).show()
    }
  }
}
