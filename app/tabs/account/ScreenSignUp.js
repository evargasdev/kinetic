import React, { useState } from "react";
import { useTranslation } from "react-i18next";
import {
    Alert,
    Keyboard,
    KeyboardAvoidingView,
    Platform,
    ScrollView,
    StyleSheet,
    Text,
    TouchableOpacity,
    TouchableWithoutFeedback,
    View
} from "react-native";
import { TextInput } from "react-native-paper";
import { supabase } from "../../subapaseClient";

export default function RegisterScreen({ navigation }) {
    const { t } = useTranslation();
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [isSecure, setIsSecure] = useState(true);
    const [loading, setLoading] = useState(false);

    const handleRegister = async () => {
        const cleanEmail = email.trim().toLowerCase();
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
            Alert.alert("Correo inválido", "Escribe un correo electrónico válido.");
            return;
        }
        if (password.length < 6) {
            Alert.alert("Contraseña débil", "La contraseña debe tener al menos 6 caracteres.");
            return;
        }

        setLoading(true);
        try {
            const { data, error } = await supabase.auth.signUp({
                email: cleanEmail,
                password,
                options: {
                    data: {
                        nombre: cleanEmail.split("@")[0],
                    },
                },
            });

            if (error) throw error;

            // Supabase devuelve identities vacío cuando el correo YA está registrado
            if (data.user && data.user.identities?.length === 0) {
                Alert.alert("Correo ya registrado", "Ya existe una cuenta con este correo. Inicia sesión o recupera tu contraseña.");
                return;
            }

            if (!data.session) {
                // Confirmación por correo activada: aún no hay sesión
                Alert.alert("Registro casi completo", "Revisa tu correo para confirmar tu cuenta.");
                navigation.goBack();
            } else {
                // Con sesión activa, AuthContext cambia automáticamente a la app
                Alert.alert("Registro exitoso", "¡Tu cuenta ha sido creada!");
            }
        } catch (error) {
            Alert.alert("Error en el registro", error.message);
        } finally {
            setLoading(false);
        }
    };

    return (
        <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
            style={styles.container}
        >
            <TouchableWithoutFeedback accessible={false} onPress={Keyboard.dismiss}>
                <ScrollView 
                    contentContainerStyle={styles.scrollContainer} 
                    showsVerticalScrollIndicator={false}
                    bounces={false}
                >
                    <View style={styles.innerContainer}>
                        <Text style={styles.title}>K I N E T I C</Text>

                        {/* INPUT CARD */}
                        <View style={styles.card}>
                            <View style={styles.inputBlock}>
                                <Text style={styles.label}>EMAIL</Text>
                                <TextInput
                                    accessibilityLabel="EMAIL"
                                    value={email}
                                    onChangeText={setEmail}
                                    underlineColor="white"
                                    activeUnderlineColor="#88adff"
                                    cursorColor="#fff"
                                    textColor="#fff"
                                    style={styles.input}
                                    placeholder="email@example.com"
                                    placeholderTextColor="#555"
                                    left={<TextInput.Icon accessible={false} importantForAccessibility="no" icon="account" color="#777" />}
                                    autoCapitalize="none"
                                    keyboardType="email-address"
                                />
                            </View>

                            <View style={styles.inputBlock}>
                                <Text style={styles.label}>PASSWORD</Text>
                                <TextInput
                                    accessibilityLabel="PASSWORD"
                                    value={password}
                                    onChangeText={setPassword}
                                    underlineColor="white"
                                    activeUnderlineColor="#88adff"
                                    cursorColor="#fff"
                                    textColor="#fff"
                                    secureTextEntry={isSecure}
                                    style={styles.input}
                                    placeholder="********"
                                    placeholderTextColor="#555"
                                    left={<TextInput.Icon accessible={false} importantForAccessibility="no" icon="lock" color="#777" />}
                                    right={<TextInput.Icon icon={isSecure ? "eye" : "eye-off"} color="#777" accessibilityLabel={isSecure ? t("show_password") : t("hide_password")} onPress={() => setIsSecure(!isSecure)} />}
                                />
                            </View>

                            <TouchableOpacity accessibilityRole="button" style={[styles.button, loading && styles.buttonDisabled]} onPress={handleRegister} disabled={loading}>
                                <Text style={styles.buttonText}>{loading ? 'CREATING ACCOUNT...' : 'REGISTER'}</Text>
                            </TouchableOpacity>

                            <View style={styles.dividerContainer}>
                                <View style={styles.divider} />
                                <View>
                                    <Text style={styles.dividerText}>OR</Text>
                                </View>
                                <View style={styles.divider} />
                            </View>

                            <TouchableOpacity accessibilityRole="button" style={styles.buttonLink} onPress={() => navigation.goBack()}>
                                <Text style={styles.buttonLinkText}>ALREADY HAVE AN ACCOUNT?</Text>
                            </TouchableOpacity>
                        </View>
                    </View>
                </ScrollView>
            </TouchableWithoutFeedback>
        </KeyboardAvoidingView>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: "#0c0e10",
    },
    scrollContainer: {
        flexGrow: 1,
        justifyContent: "center",
    },
    innerContainer: {
        padding: 20,
    },
    title: {
        color: "#fff",
        fontSize: 32,
        textAlign: "center",
        marginBottom: 20,
        fontFamily: "Lexend_800ExtraBold",
    },
    card: {
        backgroundColor: "#171a1c",
        padding: 30,
        borderRadius: 12,
        marginTop: 20,
    },
    inputBlock: {
        marginBottom: 16,
    },
    label: {
        color: "#aaa",
        fontSize: 12,
        letterSpacing: 2,
        fontFamily: "Manrope_700Bold",
        marginBottom: 8
    },
    input: {
        backgroundColor: "#232629",
        color: "#fff",
        borderRadius: 10,
        fontSize: 14
    },
    button: {
        backgroundColor: "#719eff",
        padding: 18,
        borderRadius: 8,
        marginTop: 10,
    },
    buttonText: {
        textAlign: "center",
        fontFamily: "Lexend_800ExtraBold",
        fontSize: 16,
        color: "#002052",
        letterSpacing: 1
    },
    buttonDisabled: {
        backgroundColor: "#aabfff",
    },
    buttonLink: {
        backgroundColor: "transparent",
        borderColor: "#719eff",
        borderWidth: 2,
        padding: 18,
        borderRadius: 8,
        marginTop: 10,
    },
    buttonLinkText: {
        textAlign: "center",
        fontFamily: "Lexend_800ExtraBold",
        fontSize: 12,
        color: "#719eff",
        letterSpacing: 1
    },
    divider: {
        flex: 1,
        height: 1,
        backgroundColor: '#777'
    },
    dividerText: {
        width: 50,
        textAlign: 'center',
        color: '#777'
    },
    dividerContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        marginVertical: 20,
    },
});