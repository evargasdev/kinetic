import Ionicons from '@react-native-vector-icons/ionicons';
import AsyncStorage from "@react-native-async-storage/async-storage";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { createStackNavigator } from "@react-navigation/stack";
import React, { useContext, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

// Contexto de Autenticación
import { AuthContext } from "../app/context/AuthContext";

// Pantallas
import { conCuenta } from "./tabs/account/Invitado";
import ScreenEditProfile from "./tabs/account/ScreenEditProfile";
import ResetPasswordScreen from "./tabs/account/ScreenResetPassword";
import ScreenAdmin from "./tabs/admin/ScreenAdmin";
import ScreenCalculator from "./tabs/calculator/ScreenCalculator";
import ScreenGym from "./tabs/gym/ScreenGym";
import PerfilHome from "./tabs/home/perfilhome";
import ScreenHistory from "./tabs/home/ScreenHistory";
import ScreenHome from "./tabs/home/ScreenHome";
import ScreenOnboarding from "./tabs/home/ScreenOnboarding";
import DetailLibrary from "./tabs/library/DetailLibrary";
import ScreenLibrary from "./tabs/library/ScreenLibrary";

// Inicio, la biblioteca y la calculadora se usan sin cuenta
const Progreso = conCuenta(ScreenHistory, "progreso");
const Gimnasios = conCuenta(ScreenGym, "gimnasios");
const Perfil = conCuenta(PerfilHome, "perfil");

const BIENVENIDA = "@viewedOnboarding";

const Tab = createBottomTabNavigator();
const Stack = createStackNavigator();

export function MyNavigation() {
  const { user, loading: authLoading, needsPasswordReset } = useContext(AuthContext);
  const insets = useSafeAreaInsets();
  
  // null: aún no se sabe. Se mira una sola vez: iniciar sesión no debe desmontar la app
  const [bienvenida, setBienvenida] = useState(null);

  useEffect(() => {
    if (authLoading || bienvenida !== null) return;
    // Las versiones anteriores la guardaban por usuario
    const claves = [BIENVENIDA, ...(user?.id ? [`${BIENVENIDA}_${user.id}`] : [])];
    Promise.all(claves.map((clave) => AsyncStorage.getItem(clave)))
      .then((vistas) => setBienvenida(vistas.every((vista) => vista === null)))
      .catch(() => setBienvenida(false));
  }, [authLoading, bienvenida, user?.id]);

  if (authLoading || bienvenida === null) {
    return (
      <View style={styles.loadingScreen}>
        <ActivityIndicator size="large" color="#88adff" />
      </View>
    );
  }

  if (needsPasswordReset) {
    return <ForceResetStack />;
  }

  if (bienvenida) return <ScreenOnboarding storageKey={BIENVENIDA} onFinish={() => setBienvenida(false)} />;

  return (
    <View style={styles.raiz}>
      <AppStack />
      {/* Sin este fondo el contenido se mezcla con los botones de Android */}
      <View style={[styles.bajoBotones, { height: insets.bottom }]} />
    </View>
  );
}

function ForceResetStack() {
  const { t } = useTranslation();
  return (
    <Stack.Navigator 
      screenOptions={{ 
        headerShown: false, 
        cardStyle: { backgroundColor: '#0c0e10' } 
      }}
    >
      <Stack.Screen 
        name="ResetPassword" 
        component={ResetPasswordScreen}
        options={{
          headerShown: true,
          title: t('change_password'),
          headerStyle: { backgroundColor: '#111416', borderBottomColor: '#24282c', borderBottomWidth: 1, shadowColor: 'transparent' },
          headerTintColor: '#fff',
          headerTitleStyle: { color: '#fff', fontFamily: 'Lexend_700Bold' },
          headerLeft: () => null, 
          gestureEnabled: false, 
        }}
      />
    </Stack.Navigator>
  );
}

function AppStack() {
  const { t } = useTranslation();
  const { user } = useContext(AuthContext);
  return (
    <Stack.Navigator
      initialRouteName="Tabs"
      screenOptions={{
        headerShown: false,
        cardStyle: { backgroundColor: '#0c0e10' }, 
      }}
    >
      <Stack.Screen name="Tabs" component={AppTabs} />
      
      {user && (
        <>
          <Stack.Screen
            name="ResetPasswordNormal"
            component={ResetPasswordScreen}
            options={{
              headerShown: true,
              title: t('change_password'),
              headerStyle: { backgroundColor: '#111416', borderBottomColor: '#24282c', borderBottomWidth: 1 },
              headerTintColor: '#fff',
              headerTitleStyle: { color: '#fff', fontFamily: 'Lexend_700Bold' },
            }}
          />

          <Stack.Screen
            name="Editar Perfil"
            component={ScreenEditProfile}
            options={{
              headerShown: true,
              title: t('edit_profile'),
              headerStyle: { backgroundColor: '#111416', borderBottomColor: '#24282c', borderBottomWidth: 1 },
              headerTintColor: '#fff',
              headerTitleStyle: { color: '#fff', fontFamily: 'Lexend_700Bold' },
            }}
          />
        </>
      )}
      <Stack.Screen name="ScreenCalculator" component={ScreenCalculator} />
    </Stack.Navigator>
  );
}

function AppTabs() {
  const insets = useSafeAreaInsets();
  const tabBarBottom = insets.bottom > 0 ? insets.bottom : 12;
  const { t } = useTranslation(); 
  const { user } = useContext(AuthContext);

  const rawRole = user?.profile?.rol || 'user';
  const userRole = rawRole.toLowerCase().trim(); 
  const isAdmin = (userRole === 'admin');

  // Lógica estricta: Si es admin, solo carga 1 pestaña. Si es user/tester, carga las 5.
  let tabScreens = [];

  if (isAdmin) {
    tabScreens = [
      { 
        name: "ADMIN", 
        component: ScreenAdmin, 
        label: t("tab_admin", "PANEL"), 
        icon: "shield-outline"
      }
    ];
  } else {
    tabScreens = [
      { name: "HOME", component: ScreenHome, label: t("tab_home", "HOME"), icon: "home-outline" },
      { name: "LIBRARY", component: StackExercises, label: t("tab_library", "LIBRARY"), icon: "library-outline" },
      { name: "PROGRESS", component: Progreso, label: t("tab_progress", "PROGRESS"), icon: "stats-chart-outline" },
      { name: "GYMS", component: Gimnasios, label: t("tab_gyms", "GYMS"), icon: "map-outline" },
      { name: "PROFILE", component: Perfil, label: t("tab_profile", "PROFILE"), icon: "person-outline" },
    ];
  }

  return (
    <Tab.Navigator
      screenOptions={{
        ...styles.nav,
        tabBarStyle: [styles.nav.tabBarStyle, { bottom: tabBarBottom }],
        sceneContainerStyle: { backgroundColor: '#0c0e10' } 
      }}
    >
      {tabScreens.map((screen) => (
        <Tab.Screen
          key={screen.name}
          name={screen.name}
          component={screen.component}
          options={{
            tabBarLabel: screen.label,
            tabBarIcon: ({ color }) => <Ionicons name={screen.icon} color={color} size={24} />,
          }}
        />
      ))}
    </Tab.Navigator>
  );
}

function StackExercises() {
  const { t } = useTranslation();
  return (
    <Stack.Navigator 
      screenOptions={{ 
        headerShown: false,
        // flex: 1 limita la altura en web; sin él, la lista dibuja los 1324 ejercicios a la vez
        cardStyle: { flex: 1, backgroundColor: '#0c0e10' } 
      }}
    >
      <Stack.Screen name="Library" component={ScreenLibrary} />
      <Stack.Screen 
        name="Más Detalles" 
        component={DetailLibrary} 
        options={{ 
          headerShown: true,
          title: t('more_details'),
          headerStyle: { backgroundColor: '#111416', borderBottomColor: '#24282c', borderBottomWidth: 1 },
          headerTintColor: '#fff',
          headerTitleStyle: { color: '#fff', fontFamily: 'Lexend_700Bold' },
        }} 
      />
    </Stack.Navigator>
  );
}

const styles = StyleSheet.create({
  loadingScreen: {
    flex: 1,
    backgroundColor: '#0c0e10',
    justifyContent: 'center',
    alignItems: 'center',
  },
  raiz: { flex: 1 },
  bajoBotones: { position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: '#0c0e10', pointerEvents: 'none' },
  nav: {
    headerShown: false,
    tabBarStyle: {
      backgroundColor: "#111416", 
      borderTopWidth: 0,
      position: "absolute",
      marginHorizontal: 16,
      height: 72,
      paddingBottom: 8,
      paddingTop: 8,
      borderRadius: 20,
      elevation: 5, 
      shadowColor: "#000", 
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.3,
      shadowRadius: 5,
    },
    tabBarActiveTintColor: "#88adff",
    tabBarInactiveTintColor: "#aaabad",
    tabBarItemStyle: { paddingHorizontal: 0 },
    tabBarLabelStyle: {
      fontFamily: "Manrope_600SemiBold",
      fontSize: 11,
      lineHeight: 16,
      marginTop: 2,
    },
  },
});
