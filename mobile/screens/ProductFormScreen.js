import { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { createProduct, updateProduct } from '../utils/qrParser';

export default function ProductFormScreen({
  initialProduct,
  apiUrl,
  authToken,
  onSaved,
  onCancel,
  onAuthExpired,
}) {
  const isEditing = Boolean(initialProduct);

  const [name, setName] = useState(initialProduct?.name || '');
  const [metal, setMetal] = useState(
    String(initialProduct?.metal || 'gold').toLowerCase()
  );
  const [purity, setPurity] = useState(initialProduct?.purity || '');
  const [grossWeight, setGrossWeight] = useState(
    initialProduct?.grossWeight !== undefined ? String(initialProduct.grossWeight) : ''
  );
  const [netWeight, setNetWeight] = useState(
    initialProduct?.netWeight !== undefined ? String(initialProduct.netWeight) : ''
  );
  const [huid, setHuid] = useState(initialProduct?.huid || '');
  const [status, setStatus] = useState(
    String(initialProduct?.status || 'available').toLowerCase()
  );

  const [saving, setSaving] = useState(false);
  const [errorText, setErrorText] = useState('');

  async function handleSave() {
    if (saving) {
      return;
    }
    setErrorText('');

    const cleanName = name.trim();
    const cleanPurity = purity.trim();
    const grossNum = Number(grossWeight.trim());
    const netNum = Number(netWeight.trim());

    if (!cleanName) {
      setErrorText('Product name is required.');
      return;
    }
    if (!cleanPurity) {
      setErrorText('Purity is required (for example: 22K or 925).');
      return;
    }
    if (!grossWeight.trim() || !Number.isFinite(grossNum) || grossNum <= 0) {
      setErrorText('Gross weight must be a number greater than 0.');
      return;
    }
    if (!netWeight.trim() || !Number.isFinite(netNum) || netNum <= 0) {
      setErrorText('Net weight must be a number greater than 0.');
      return;
    }
    if (netNum > grossNum) {
      setErrorText('Net weight must not be more than gross weight.');
      return;
    }

    const payload = {
      name: cleanName,
      metal,
      purity: cleanPurity,
      grossWeight: grossNum.toFixed(3),
      netWeight: netNum.toFixed(3),
      huid: huid.trim() || null,
      status,
    };

    setSaving(true);
    try {
      const saved = isEditing
        ? await updateProduct(initialProduct.id, payload, apiUrl, authToken)
        : await createProduct(payload, apiUrl, authToken);
      onSaved(saved, isEditing);
    } catch (error) {
      if (error.isAuthError) {
        onAuthExpired(error.message);
        return;
      }
      setErrorText(error.message || 'Could not save product.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView contentContainerStyle={styles.container}>
        <View style={styles.card}>
          <Text style={styles.heading}>
            {isEditing ? 'Edit Product' : 'Add Product'}
          </Text>

          {errorText ? (
            <View style={styles.errorBox}>
              <Text style={styles.errorText}>{errorText}</Text>
            </View>
          ) : null}

          <Text style={styles.label}>Name *</Text>
          <TextInput
            style={styles.input}
            value={name}
            onChangeText={setName}
            placeholder="e.g. Gold Ring"
            editable={!saving}
          />

          <Text style={styles.label}>Metal *</Text>
          <View style={styles.optionRow}>
            {['gold', 'silver'].map((option) => (
              <Pressable
                key={option}
                style={[
                  styles.optionButton,
                  metal === option && styles.optionButtonActive,
                ]}
                onPress={() => setMetal(option)}
                disabled={saving}
              >
                <Text
                  style={[
                    styles.optionText,
                    metal === option && styles.optionTextActive,
                  ]}
                >
                  {option}
                </Text>
              </Pressable>
            ))}
          </View>

          <Text style={styles.label}>Purity *</Text>
          <TextInput
            style={styles.input}
            value={purity}
            onChangeText={setPurity}
            placeholder="e.g. 22K or 925"
            editable={!saving}
          />

          <Text style={styles.label}>Gross Weight (g) *</Text>
          <TextInput
            style={styles.input}
            value={grossWeight}
            onChangeText={setGrossWeight}
            placeholder="e.g. 10.500"
            keyboardType="decimal-pad"
            editable={!saving}
          />

          <Text style={styles.label}>Net Weight (g) *</Text>
          <TextInput
            style={styles.input}
            value={netWeight}
            onChangeText={setNetWeight}
            placeholder="e.g. 9.800"
            keyboardType="decimal-pad"
            editable={!saving}
          />

          <Text style={styles.label}>HUID (optional)</Text>
          <TextInput
            style={styles.input}
            value={huid}
            onChangeText={setHuid}
            placeholder="e.g. AB1234"
            autoCapitalize="characters"
            editable={!saving}
          />

          {isEditing && (
            <>
              <Text style={styles.label}>Status</Text>
              <View style={styles.optionRow}>
                {['available', 'sold'].map((option) => (
                  <Pressable
                    key={option}
                    style={[
                      styles.optionButton,
                      status === option && styles.optionButtonActive,
                    ]}
                    onPress={() => setStatus(option)}
                    disabled={saving}
                  >
                    <Text
                      style={[
                        styles.optionText,
                        status === option && styles.optionTextActive,
                      ]}
                    >
                      {option}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </>
          )}

          <View style={styles.actionsRow}>
            <Pressable
              style={[styles.cancelButton, styles.actionFlex]}
              onPress={onCancel}
              disabled={saving}
            >
              <Text style={styles.cancelButtonText}>Cancel</Text>
            </Pressable>
            <Pressable
              style={[
                styles.saveButton,
                styles.actionFlex,
                saving && styles.disabled,
              ]}
              onPress={handleSave}
              disabled={saving}
            >
              {saving ? (
                <ActivityIndicator color="#ffffff" />
              ) : (
                <Text style={styles.saveButtonText}>
                  {isEditing ? 'Save Changes' : 'Add Product'}
                </Text>
              )}
            </Pressable>
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  container: {
    padding: 16,
    paddingBottom: 32,
  },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 18,
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
    elevation: 3,
  },
  heading: {
    fontSize: 20,
    fontWeight: '700',
    color: '#2c2620',
    marginBottom: 14,
  },
  errorBox: {
    backgroundColor: '#fde8e8',
    borderColor: '#f5bcbc',
    borderWidth: 1,
    borderRadius: 10,
    padding: 12,
    marginBottom: 14,
  },
  errorText: {
    color: '#a61b1b',
    fontSize: 14,
    fontWeight: '600',
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: '#2c2620',
    marginBottom: 6,
  },
  input: {
    borderWidth: 1,
    borderColor: '#ddd5c7',
    backgroundColor: '#faf8f3',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 15,
    color: '#2c2620',
    marginBottom: 14,
  },
  optionRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 14,
  },
  optionButton: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#ddd5c7',
    backgroundColor: '#faf8f3',
    alignItems: 'center',
  },
  optionButtonActive: {
    backgroundColor: '#8a6d3b',
    borderColor: '#8a6d3b',
  },
  optionText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#2c2620',
    textTransform: 'capitalize',
  },
  optionTextActive: {
    color: '#ffffff',
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 6,
  },
  actionFlex: {
    flex: 1,
  },
  cancelButton: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#cfc5b4',
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
  },
  cancelButtonText: {
    color: '#4a4138',
    fontSize: 15,
    fontWeight: '700',
  },
  saveButton: {
    backgroundColor: '#8a6d3b',
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
  },
  saveButtonText: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '700',
  },
  disabled: {
    opacity: 0.7,
  },
});
