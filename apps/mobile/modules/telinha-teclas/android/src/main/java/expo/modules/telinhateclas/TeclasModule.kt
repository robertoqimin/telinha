package expo.modules.telinhateclas

import android.app.Activity
import android.view.InputDevice
import android.view.KeyEvent
import android.view.Window
import android.widget.EditText
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/**
 * Teclas de teclado físico e de controle remoto para os atalhos do player.
 *
 * O React Native não avisa o JS das teclas apertadas. Aqui o módulo se põe na frente da janela da
 * Activity e fica com as teclas que o JS pediu (`capturar`), antes de o Android usá-las para mover
 * o foco. As outras seguem o caminho de sempre.
 */
class TeclasModule : Module() {
  /** Códigos (KeyEvent.KEYCODE_*) que o JS quer receber agora. Vazio: nenhuma tecla é desviada. */
  @Volatile
  private var capturadas: Set<Int> = emptySet()

  override fun definition() = ModuleDefinition {
    Name("TelinhaTeclas")

    Events("onTecla")

    Function("capturar") { codigos: List<Int> ->
      capturadas = codigos.toSet()
      val activity = appContext.currentActivity ?: return@Function
      activity.runOnUiThread { instalar(activity) }
    }

    OnActivityEntersForeground {
      appContext.currentActivity?.let { instalar(it) }
    }
  }

  /** Põe o interceptador na janela da Activity, uma vez só. */
  private fun instalar(activity: Activity) {
    val janela = activity.window ?: return
    val original = janela.callback ?: return
    if (original is Interceptador) return
    janela.callback = Interceptador(original)
  }

  private fun deveCapturar(evento: KeyEvent): Boolean {
    if (evento.keyCode !in capturadas) return false
    if (evento.isCtrlPressed || evento.isAltPressed || evento.isMetaPressed) return false
    // Digitando num campo de texto, as teclas são do campo.
    if (appContext.currentActivity?.currentFocus is EditText) return false
    // As setas do controle remoto (D-pad) continuam movendo o foco; só as do teclado viram atalho.
    if (ehSeta(evento.keyCode) && !deTeclado(evento)) return false
    return true
  }

  private fun ehSeta(codigo: Int) =
    codigo == KeyEvent.KEYCODE_DPAD_UP ||
      codigo == KeyEvent.KEYCODE_DPAD_DOWN ||
      codigo == KeyEvent.KEYCODE_DPAD_LEFT ||
      codigo == KeyEvent.KEYCODE_DPAD_RIGHT

  private fun deTeclado(evento: KeyEvent) =
    evento.device?.keyboardType == InputDevice.KEYBOARD_TYPE_ALPHABETIC

  private inner class Interceptador(private val original: Window.Callback) : Window.Callback by original {
    override fun dispatchKeyEvent(event: KeyEvent): Boolean {
      if (!deveCapturar(event)) return original.dispatchKeyEvent(event)
      if (event.action == KeyEvent.ACTION_DOWN) {
        sendEvent("onTecla", mapOf("codigo" to event.keyCode, "repete" to (event.repeatCount > 0)))
      }
      // A tecla solta também fica aqui, para não chegar pela metade a quem está focado.
      return true
    }
  }
}
