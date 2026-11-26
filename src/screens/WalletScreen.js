import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  Modal,
  TextInput,
  Alert,
  ActivityIndicator,
  Image,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  subscribeToTransactions,
  addTransaction,
  deleteTransaction,
} from '../services/walletService';
import { COLORS } from '../theme/colors';

export default function WalletScreen({ role, onLogout }) {
  const [transactions, setTransactions] = useState([]);
  const [totalBalance, setTotalBalance] = useState(0);
  const [modalVisible, setModalVisible] = useState(false);
  const [type, setType] = useState('income');
  const [amount, setAmount] = useState('');
  const [description, setDescription] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const unsub = subscribeToTransactions((list, balance) => {
      setTransactions(list);
      setTotalBalance(balance);
    });
    return () => unsub();
  }, []);

 const formatMoney = (val) => {
    const safeVal = Number(val) || 0;
    return safeVal.toLocaleString('tr-TR', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  };

  const formatDate = (timestamp) => {
    if (!timestamp) return 'Az önce';
    return timestamp.toDate().toLocaleDateString('tr-TR', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  };

  const handleSave = async () => {
    const numericAmount = parseFloat(amount.replace(',', '.'));
    if (!numericAmount || numericAmount <= 0 || !description.trim()) {
      Alert.alert('Eksik Bilgi', 'Lütfen geçerli bir tutar ve açıklama girin.');
      return;
    }

    setSaving(true);
    try {
      await addTransaction(type, numericAmount, description);
      setModalVisible(false);
      setAmount('');
      setDescription('');
    } catch (error) {
      Alert.alert('Hata', 'İşlem kaydedilemedi: ' + error.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = (id) => {
    Alert.alert('Kaydı Sil', 'Bu kasa hareketini silmek istediğinize emin misiniz?', [
      { text: 'İptal', style: 'cancel' },
      { text: 'Sil', style: 'destructive', onPress: () => deleteTransaction(id) },
    ]);
  };

  const renderItem = ({ item }) => {
    const isIncome = item.type === 'income';
    return (
      <View style={styles.txCard}>
        <View
          style={[
            styles.iconBox,
            { backgroundColor: isIncome ? '#E6F4EA' : '#FCE8E6' },
          ]}
        >
          <Ionicons
            name={isIncome ? 'arrow-down' : 'arrow-up'}
            size={20}
            color={isIncome ? COLORS.income : COLORS.expense}
          />
        </View>

        <View style={styles.txInfo}>
          <Text style={styles.txDesc}>{item.description}</Text>
          <Text style={styles.txDate}>{formatDate(item.created_at)}</Text>
        </View>

        <View style={styles.txRight}>
          <Text
            style={[
              styles.txAmount,
              { color: isIncome ? COLORS.income : COLORS.expense },
            ]}
          >
            {isIncome ? '+' : '-'}₺{formatMoney(item.amount)}
          </Text>
          {role === 'admin' && (
            <TouchableOpacity
              onPress={() => handleDelete(item.id)}
              style={{ marginTop: 4 }}
            >
              <Ionicons name="trash-outline" size={16} color={COLORS.textLight} />
            </TouchableOpacity>
          )}
        </View>
      </View>
    );
  };

  return (
    <View style={styles.container}>
      {/* Üst Başlık ve Sol Üstte Dernek Logosu */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <View style={styles.headerLogoBox}>
            <Image
              source={require('../../assets/logo.png')}
              style={styles.headerLogo}
              resizeMode="contain"
            />
          </View>
          <View>
            <Text style={styles.headerTitle}>Dernek Kasası</Text>
            <Text style={styles.headerSub}>
              {role === 'admin' ? 'Yönetici Modu' : 'Üye Görünümü'}
            </Text>
          </View>
        </View>

        <TouchableOpacity style={styles.logoutBtn} onPress={onLogout}>
          <Ionicons name="log-out-outline" size={22} color={COLORS.expense} />
        </TouchableOpacity>
      </View>

      {/* Toplam Bakiye Kartı */}
      <View style={styles.balanceCard}>
        <Text style={styles.balanceLabel}>Güncel Toplam Bakiye</Text>
        <Text style={styles.balanceValue}>₺ {formatMoney(totalBalance)}</Text>

        {role === 'admin' && (
          <TouchableOpacity
            style={styles.addBtn}
            onPress={() => setModalVisible(true)}
          >
            <Ionicons name="add-circle-outline" size={20} color={COLORS.primary} />
            <Text style={styles.addBtnText}>Gelir / Gider Ekle</Text>
          </TouchableOpacity>
        )}
      </View>

      <Text style={styles.sectionTitle}>Son Kasa Hareketleri</Text>

      <FlatList
        data={transactions}
        keyExtractor={(item) => item.id}
        renderItem={renderItem}
        contentContainerStyle={{ paddingBottom: 20 }}
        ListEmptyComponent={
          <Text style={styles.emptyText}>Henüz kasa hareketi bulunmuyor.</Text>
        }
      />

      {/* Yönetici Gelir/Gider Ekleme Modalı */}
      <Modal visible={modalVisible} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Yeni Kasa İşlemi</Text>

            <View style={styles.typeRow}>
              <TouchableOpacity
                style={[styles.typeBtn, type === 'income' && styles.typeIncomeActive]}
                onPress={() => setType('income')}
              >
                <Text
                  style={[
                    styles.typeText,
                    type === 'income' && { color: COLORS.white },
                  ]}
                >
                  Gelir (+)
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.typeBtn, type === 'expense' && styles.typeExpenseActive]}
                onPress={() => setType('expense')}
              >
                <Text
                  style={[
                    styles.typeText,
                    type === 'expense' && { color: COLORS.white },
                  ]}
                >
                  Gider (-)
                </Text>
              </TouchableOpacity>
            </View>

            <TextInput
              style={styles.input}
              placeholder="Tutar (Örn: 1500)"
              keyboardType="numeric"
              value={amount}
              onChangeText={setAmount}
            />

            <TextInput
              style={styles.input}
              placeholder="Açıklama (Örn: Aidat veya Etkinlik Gideri)"
              value={description}
              onChangeText={setDescription}
            />

            <View style={styles.modalActions}>
              <TouchableOpacity
                style={styles.cancelBtn}
                onPress={() => setModalVisible(false)}
              >
                <Text style={styles.cancelText}>İptal</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.saveBtn}
                onPress={handleSave}
                disabled={saving}
              >
                {saving ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <Text style={styles.saveText}>Kaydet</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background, paddingHorizontal: 18, paddingTop: 50 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18 },
  headerLeft: { flexDirection: 'row', alignItems: 'center' },
  headerLogoBox: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: COLORS.white,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  headerLogo: { width: 38, height: 38 },
  headerTitle: { fontSize: 22, fontWeight: '700', color: COLORS.primary },
  headerSub: { fontSize: 12, color: COLORS.textLight, marginTop: 2 },
  logoutBtn: { padding: 8, backgroundColor: '#FCE8E6', borderRadius: 10 },
  balanceCard: {
    backgroundColor: COLORS.primary,
    borderRadius: 20,
    padding: 22,
    marginBottom: 22,
  },
  balanceLabel: { color: '#D1DFD5', fontSize: 13, fontWeight: '500' },
  balanceValue: { color: COLORS.white, fontSize: 32, fontWeight: '800', marginTop: 6 },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.white,
    alignSelf: 'flex-start',
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 10,
    marginTop: 16,
  },
  addBtnText: { color: COLORS.primary, fontWeight: '700', marginLeft: 6, fontSize: 13 },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: COLORS.text, marginBottom: 12 },
  txCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.card,
    padding: 14,
    borderRadius: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  iconBox: { width: 40, height: 40, borderRadius: 12, justifyContent: 'center', alignItems: 'center' },
  txInfo: { flex: 1, marginLeft: 12 },
  txDesc: { fontSize: 15, fontWeight: '600', color: COLORS.text },
  txDate: { fontSize: 12, color: COLORS.textLight, marginTop: 3 },
  txRight: { alignItems: 'flex-end' },
  txAmount: { fontSize: 15, fontWeight: '700' },
  emptyText: { textAlign: 'center', color: COLORS.textLight, marginTop: 30 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'center', padding: 20 },
  modalContent: { backgroundColor: COLORS.white, borderRadius: 20, padding: 22 },
  modalTitle: { fontSize: 18, fontWeight: '700', color: COLORS.primary, marginBottom: 16, textAlign: 'center' },
  typeRow: { flexDirection: 'row', marginBottom: 14, gap: 10 },
  typeBtn: { flex: 1, paddingVertical: 10, borderRadius: 10, borderWidth: 1, borderColor: COLORS.border, alignItems: 'center' },
  typeIncomeActive: { backgroundColor: COLORS.income, borderColor: COLORS.income },
  typeExpenseActive: { backgroundColor: COLORS.expense, borderColor: COLORS.expense },
  typeText: { fontWeight: '700', color: COLORS.text },
  input: {
    backgroundColor: COLORS.background,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    padding: 13,
    fontSize: 15,
    marginBottom: 12,
  },
  modalActions: { flexDirection: 'row', justifyContent: 'flex-end', marginTop: 8, gap: 10 },
  cancelBtn: { paddingVertical: 12, paddingHorizontal: 18 },
  cancelText: { color: COLORS.textLight, fontWeight: '600' },
  saveBtn: { backgroundColor: COLORS.primary, paddingVertical: 12, paddingHorizontal: 22, borderRadius: 10 },
  saveText: { color: COLORS.white, fontWeight: '700' },
});