package br.edu.ufcg.projeto1.buska;

import android.app.Activity;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.PowerManager;
import android.provider.Settings;

import com.facebook.react.bridge.Promise;
import com.facebook.react.bridge.ReactApplicationContext;
import com.facebook.react.bridge.ReactContextBaseJavaModule;
import com.facebook.react.bridge.ReactMethod;

/**
 * Pede ao Android para não restringir o BusKá em segundo plano. Abre a janela do sistema
 * "Permitir que o app seja sempre executado em segundo plano?", que se resolve com um toque.
 * Sem isso o aluno teria de achar o app na lista geral de otimização de bateria.
 */
public class BateriaModule extends ReactContextBaseJavaModule {

  BateriaModule(ReactApplicationContext context) {
    super(context);
  }

  @Override
  public String getName() {
    return "Bateria";
  }

  // Devolve true quando a janela abriu. false manda o JS cair na lista geral de ajustes.
  @ReactMethod
  public void pedirSemRestricao(Promise promise) {
    Activity activity = getCurrentActivity();
    if (activity == null) {
      promise.resolve(false);
      return;
    }
    String pacote = activity.getPackageName();
    PowerManager energia = (PowerManager) activity.getSystemService(Context.POWER_SERVICE);
    if (energia != null && energia.isIgnoringBatteryOptimizations(pacote)) {
      promise.resolve(true);
      return;
    }
    try {
      Intent pedido = new Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS);
      pedido.setData(Uri.parse("package:" + pacote));
      activity.startActivity(pedido);
      promise.resolve(true);
    } catch (Exception erro) {
      promise.resolve(false);
    }
  }
}
