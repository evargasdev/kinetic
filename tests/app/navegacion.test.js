/* eslint-env jest */
import { NavigationContainer, useNavigation } from '@react-navigation/native';
import { createStackNavigator } from '@react-navigation/stack';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import React from 'react';
import { Text } from 'react-native';

// Usa la librería real: una incompatibilidad con React Native cierra la app al abrirla
const Stack = createStackNavigator();
const Uno = () => { const nav = useNavigation(); return <Text onPress={() => nav.navigate('Dos')}>Primera</Text>; };
const Dos = () => <Text>Segunda</Text>;

test('la navegación abre y cambia de pantalla', async () => {
  jest.useFakeTimers();
  render(<NavigationContainer><Stack.Navigator><Stack.Screen name="Uno" component={Uno} /><Stack.Screen name="Dos" component={Dos} /></Stack.Navigator></NavigationContainer>);
  fireEvent.press(screen.getByText('Primera'));
  await act(async () => { await jest.advanceTimersByTimeAsync(1000); });
  expect(screen.getByText('Segunda')).toBeTruthy();
  jest.useRealTimers();
});
