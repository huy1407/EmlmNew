import React from "react";
import { View, Text, StyleSheet } from "react-native";

interface OfflineNoticeProps {
  date?: string | null;
}

// Ghi chú khi màn hình đang hiển thị dữ liệu dự phòng (không kết nối được API)
export default function OfflineNotice({ date }: OfflineNoticeProps) {
  if (!date) return null;
  return (
    <View style={styles.container}>
      <Text style={styles.text}>
        Chưa kết nối được máy chủ vcc.gov.vn. Đang hiển thị dữ liệu lưu ngày {date}.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: "#FFF4CE",
    borderColor: "#F2D675",
    borderWidth: 1,
    borderRadius: 8,
    marginHorizontal: 12,
    marginVertical: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  text: {
    color: "#6B5200",
    fontSize: 13,
    textAlign: "center",
  },
});
