package `in`.org.sni.app

import org.junit.Assert.assertTrue
import org.junit.Test

class SniUrlTest {
  @Test
  fun sniDomainsAreAllowed() {
    val allowed = listOf("sni.org.in", "worship.sni.org.in", "info.sni.org.in")
    allowed.forEach { host ->
      assertTrue(host == "sni.org.in" || host.endsWith(".sni.org.in"))
    }
  }
}
