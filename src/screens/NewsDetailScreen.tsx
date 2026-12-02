import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  ScrollView,
  Pressable,
  Linking,
  StyleSheet,
  Alert,
  ActivityIndicator,
  Image,
  Dimensions
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import DisclaimerBanner from "../components/DisclaimerBanner";
import { formatDate, shareWithDisclaimer } from "../utils";
import { getNewsDetail, getOfflineDate } from "../api/client";
import OfflineNotice from "../components/OfflineNotice";
import type { NewsItem } from "../types";
import { theme } from "../styles/theme";
import RenderHTML from "react-native-render-html";
interface NewsDetailScreenProps {
  id: string;
  onBack?: () => void;
  onViewDetail?: () => void;
}

export default function NewsDetailScreen({ id, onViewDetail }: NewsDetailScreenProps) {
  const [newsDetail, setNewsDetail] = useState<any | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [offlineDate, setOfflineDate] = useState<string | null>(null);

  useEffect(() => {
    onViewDetail?.();

    if (id) {
      loadNewsDetail(id);
    } else {
      setIsLoading(false);
    }
  }, [id, onViewDetail]);

  const loadNewsDetail = async (id: string) => {
    setIsLoading(true);
    try {
      const detail = await getNewsDetail(id);
      if (detail) {
        setNewsDetail(detail);
        setOfflineDate(getOfflineDate(detail));
      }
    } catch (error) {
      console.error("Error loading news detail:", error);
    } finally {
      setIsLoading(false);
    }
  };

  if (!newsDetail) {
    return (
      <ScrollView style={styles.container} contentContainerStyle={styles.content}>
        <View style={styles.loadingContainer}>
          {isLoading ? (
            <ActivityIndicator size="large" color={theme.colors.primary} />
          ) : (
            <>
              <Text style={styles.loadingText}>
                Không tải được tin tức. Vui lòng kiểm tra kết nối mạng.
              </Text>
              <Pressable style={styles.retryButton} onPress={() => loadNewsDetail(id)}>
                <Text style={styles.retryText}>Thử lại</Text>
              </Pressable>
            </>
          )}
        </View>
      </ScrollView>
    );
  }

  const handleOpenSource = () => {
    if (newsDetail.sourceUrl) {
      Alert.alert(
        "Mở liên kết bên ngoài",
        "Bạn sắp rời khỏi ứng dụng để xem tài liệu tham khảo. Thông tin chỉ mang tính tham khảo.",
        [
          { text: "Hủy", style: "cancel" },
          {
            text: "Mở",
            onPress: () => Linking.openURL(newsDetail.sourceUrl!),
          },
        ]
      );
    }
  };

  const handleShare = () => {
    shareWithDisclaimer(newsDetail.title, newsDetail.summary, newsDetail.sourceUrl);
  };

  const displayImage = newsDetail.files_url || newsDetail.imageUrl;
  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <OfflineNotice date={offlineDate} />
      {isLoading && (
        <View style={styles.loadingIndicator}>
          <ActivityIndicator size="large" color={theme.colors.primary} />
        </View>
      )}

      {/* Title */}
      <Text style={styles.title}>{newsDetail.title}</Text>

      {/* Meta Info - Category and Date */}
      <View style={styles.metaContainer}>
        {!!(newsDetail.category || newsDetail.category_ids) && (
          <View style={styles.metaRow}>
            <Ionicons name="folder-outline" size={16} color={theme.colors.primary} />
            <Text style={styles.metaText}>{newsDetail.category || newsDetail.category_ids}</Text>
          </View>
        )}

        <View style={styles.metaRow}>
          <Ionicons name="time-outline" size={16} color={theme.colors.primary} />
          <Text style={styles.metaText}>
            {newsDetail.date || formatDate(newsDetail.modify || newsDetail.publishedAt)}
          </Text>
        </View>
      </View>

      {/* Image */}
      {!!displayImage && (
        <Image
          source={{ uri: displayImage }}
          style={styles.detailImage}
          onError={(e) => console.log("[v0] Image failed to load:", e.nativeEvent.error)}
        />
      )}

      {/* Summary */}
      {/*{newsDetail.summary && (*/}
      {/*  <Text style={styles.summary}>{newsDetail.summary}</Text>*/}
      {/*)}*/}

      {/* Content */}
      {!!newsDetail.content && (
        <>
          {/*<Text style={styles.contentLabel}>Nội dung:</Text>*/}
          <RenderHTML
              source={{ html: newsDetail.content }}
              contentWidth={Dimensions.get("window").width - 20}
              baseStyle={{
                fontSize: 18,
                fontFamily: 'SegoeUI',
                color: 'black',
                fontWeight:'normal'
              }}
          />
          {/*<Text style={styles.contentText}>{newsDetail.content}</Text>*/}
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  retryButton: {
    marginTop: 16,
    paddingHorizontal: 24,
    paddingVertical: 10,
    borderRadius: 20,
    backgroundColor: theme.colors.primary,
  },
  retryText: { color: "white", fontWeight: "600" },
  container: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  content: {
    padding: 16,
    paddingBottom: 32
  },
  title: {
    fontSize: 22,
    fontWeight: "700",
    color: theme.colors.text,
    marginBottom: 12,
    lineHeight: 28,
  },
  metaContainer: {
    marginBottom: 16,
    paddingBottom: 12,
  },
  metaRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 8,
  },
  metaText: {
    fontSize: 14,
    color: theme.colors.muted,
    marginLeft: 8,
    fontWeight: "500",
  },
  detailImage: {
    width: "100%",
    height: 220,
    borderRadius: 8,
    marginBottom: 16,
    backgroundColor: theme.colors.muted,
  },
  summary: {
    fontSize: 16,
    color: theme.colors.text,
    lineHeight: 24,
    marginBottom: 16,
    fontWeight: "500",
  },
  contentLabel: {
    fontSize: 15,
    fontWeight: "700",
    color: theme.colors.text,
    marginBottom: 8,
  },
  contentText: {
    fontSize: 15,
    color: theme.colors.text,
    lineHeight: 24,
    marginBottom: 24,
  },
  actions: {
    flexDirection: "row",
    gap: 12,
    flexWrap: "wrap",
    marginTop: 8,
  },
  btn: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 8,
    backgroundColor: theme.colors.primary,
    flex: 1,
    minWidth: 140,
    justifyContent: "center",
  },
  btnIcon: {
    marginRight: 8,
  },
  btnText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#fff",
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingVertical: 40,
  },
  loadingText: {
    fontSize: 16,
    color: theme.colors.muted,
    fontWeight: "500",
  },
  loadingIndicator: {
    paddingVertical: 16,
    justifyContent: "center",
    alignItems: "center",
  },
});
