import * as Updates from 'expo-updates';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, AppState, Platform } from 'react-native';
import TarjetaAviso from './TarjetaAviso';

const PAUSA = 60 * 1000; // al cambiar mucho de app no se pregunta cada vez

// Las mejoras (EAS Update) solo se aplican al arrancar de cero, y Android puede dejar
// la app viva durante días. Se buscan también al volver a ella y se aplican con un botón.
export default function AvisoMejoras() {
  const { t } = useTranslation();
  const { isUpdatePending } = Updates.useUpdates();
  const [aplicando, setAplicando] = useState(false);

  useEffect(() => {
    if (Platform.OS === 'web' || !Updates.isEnabled || isUpdatePending) return undefined;
    let ultima = Date.now(); // al arrancar ya se busca sola
    const suscripcion = AppState.addEventListener('change', async (estado) => {
      if (estado !== 'active' || Date.now() - ultima < PAUSA) return;
      ultima = Date.now();
      try {
        if ((await Updates.checkForUpdateAsync()).isAvailable) await Updates.fetchUpdateAsync();
      } catch (error) {
        console.warn('No se pudieron buscar mejoras:', error.message); // sin red: otra vez será
      }
    });
    return () => suscripcion.remove();
  }, [isUpdatePending]);

  if (!isUpdatePending) return null;

  const aplicar = async () => {
    setAplicando(true);
    try {
      await Updates.reloadAsync();
    } catch (error) {
      console.error('No se pudieron aplicar las mejoras:', error);
      setAplicando(false);
      Alert.alert(t('error'), t('improve_error'));
    }
  };

  return (
    <TarjetaAviso
      titulo={t('improve_title')}
      texto={t('improve_text')}
      boton={t(aplicando ? 'improve_applying' : 'improve_apply')}
      onPress={aplicar}
      ocupado={aplicando}
    />
  );
}
