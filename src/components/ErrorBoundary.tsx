import React from 'react';
import { View } from 'react-native';
import i18n from '@/i18n';
import { Button, Icon, Text } from './ui';

interface State {
  error: Error | null;
}

/** Last-resort boundary: keeps a rendering bug in one screen from crashing the whole app. */
export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error) {
    if (__DEV__) console.warn('Rafeeq error boundary', error);
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32, gap: 16 }}>
        <Icon name="alert-circle-outline" size={48} color="error" />
        <Text variant="title" align="center">
          {i18n.t('errors.title')}
        </Text>
        <Text variant="body" color="onSurfaceVariant" align="center">
          {i18n.t('errors.body')}
        </Text>
        <Button label={i18n.t('errors.retry')} onPress={() => this.setState({ error: null })} />
      </View>
    );
  }
}
