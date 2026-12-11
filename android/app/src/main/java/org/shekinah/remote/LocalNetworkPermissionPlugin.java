package org.shekinah.remote;

import android.Manifest;
import android.os.Build;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

@CapacitorPlugin(
    name = "LocalNetworkPermission",
    permissions = {
        @Permission(alias = "localNetwork", strings = { Manifest.permission.ACCESS_LOCAL_NETWORK })
    }
)
public class LocalNetworkPermissionPlugin extends Plugin {
    @PluginMethod
    public void request(PluginCall call) {
        if (Build.VERSION.SDK_INT < 37 || getPermissionState("localNetwork") == PermissionState.GRANTED) {
            resolvePermission(call);
            return;
        }
        requestPermissionForAlias("localNetwork", call, "permissionResult");
    }

    @PermissionCallback
    public void permissionResult(PluginCall call) {
        resolvePermission(call);
    }

    private void resolvePermission(PluginCall call) {
        JSObject result = new JSObject();
        result.put(
            "granted",
            Build.VERSION.SDK_INT < 37 || getPermissionState("localNetwork") == PermissionState.GRANTED
        );
        call.resolve(result);
    }
}
