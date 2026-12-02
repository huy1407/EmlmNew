import React, { useState, useEffect, useCallback } from "react";
import {
  View,
  FlatList,
  TextInput,
  ActivityIndicator,
  StyleSheet,
  RefreshControl,
  Pressable,
  Text,
} from "react-native";
import ListItemRow from "../components/ListItemRow";
import SkeletonLoader from "../components/SkeletonLoader";
import OfflineNotice from "../components/OfflineNotice";
import { fetchNewsPage } from "../api/client";
import type { Route } from "../types";
import { theme } from "../styles/theme";

interface NewsListScreenProps {
  onNavigate: (route: Route) => void;
}

// Tin trong danh sách (dữ liệu từ API gốc vcc.gov.vn, chuyên mục Bán hàng đa cấp)
interface NewsRow {
  id: string;
  title: string;
  date?: string;
  summary?: string;
  files_url?: string;
}

export default function NewsListScreen({ onNavigate }: NewsListScreenProps) {
  const [news, setNews] = useState<NewsRow[]>([]);
  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(true);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [offlineDate, setOfflineDate] = useState<string | null>(null);
  const [searchText, setSearchText] = useState("");

  const loadPage = useCallback(async (nextPage: number, refresh = false) => {
    setIsLoading(true);
    setError(null);
    try {
      const result = await fetchNewsPage(nextPage, { refresh });
      setNews((prev) => {
        const base = nextPage === 1 ? [] : prev;
        const ids = new Set(base.map((n) => n.id));
        return base.concat(result.items.filter((n: NewsRow) => !ids.has(n.id)));
      });
      setPage(nextPage);
      setHasMore(result.hasMore);
      setOfflineDate(result.offlineDate);
    } catch (e) {
      console.log("Error loading news:", e);
      setError("Không tải được tin tức. Vui lòng kiểm tra kết nối mạng.");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadPage(1);
  }, [loadPage]);

  const handleRefresh = async () => {
    setIsRefreshing(true);
    await loadPage(1, true);
    setIsRefreshing(false);
  };

  const keyword = searchText.trim().toLowerCase();

  const handleLoadMore = () => {
    // Khi đang tìm kiếm thì chỉ lọc trong các tin đã tải
    if (!isLoading && hasMore && !keyword && news.length > 0) {
      loadPage(page + 1);
    }
  };

  const visibleNews = keyword
    ? news.filter(
        (n) =>
          (n.title || "").toLowerCase().includes(keyword) ||
          (n.summary || "").toLowerCase().includes(keyword)
      )
    : news;

  const renderHeader = () => (
    <>
      <View style={styles.listHeader}>
        <Pressable style={styles.backBtn} onPress={() => onNavigate({ name: "home" })}>
          <Text style={styles.listHeaderTitle}>←</Text>
        </Pressable>
        <Text style={styles.listHeaderTitle}>Tin tức</Text>
        <Text style={{ color: theme.colors.primary }}>X</Text>
      </View>
      <View style={styles.headerContainer}>
        <View style={styles.searchInputContainer}>
          <TextInput
            style={styles.searchInput}
            placeholder="Tìm trong các tin đã tải..."
            placeholderTextColor={theme.colors.muted}
            value={searchText}
            onChangeText={setSearchText}
          />
          {searchText ? (
            <Pressable style={styles.closeSearchBtn} onPress={() => setSearchText("")}>
              <Text style={styles.closeSearchIcon}>✕</Text>
            </Pressable>
          ) : null}
        </View>
      </View>
      <OfflineNotice date={offlineDate} />
    </>
  );

  if (news.length === 0 && (isLoading || error)) {
    return (
      <View style={{ flex: 1 }}>
        {renderHeader()}
        {isLoading ? (
          <SkeletonLoader count={8} />
        ) : (
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyText}>{error}</Text>
            <Pressable style={styles.retryButton} onPress={() => loadPage(1, true)}>
              <Text style={styles.retryText}>Thử lại</Text>
            </Pressable>
          </View>
        )}
      </View>
    );
  }

  return (
    <View style={{ flex: 1 }}>
      {renderHeader()}
      <FlatList
        data={visibleNews}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <ListItemRow
            title={item.title}
            subtitle={item.date}
            imageUrl={item.files_url}
            onPress={() => onNavigate({ name: "news-detail", params: { id: item.id } })}
          />
        )}
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyText}>Không tìm thấy tin tức</Text>
          </View>
        }
        ListFooterComponent={
          isLoading && news.length > 0 ? (
            <View style={styles.footerLoadingContainer}>
              <ActivityIndicator size="small" color={theme.colors.primary} />
            </View>
          ) : error ? (
            <Pressable style={styles.footerLoadingContainer} onPress={handleLoadMore}>
              <Text style={styles.emptyText}>Không tải được thêm tin. Chạm để thử lại.</Text>
            </Pressable>
          ) : null
        }
        onEndReached={handleLoadMore}
        onEndReachedThreshold={0.3}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={handleRefresh}
            tintColor={theme.colors.primary}
          />
        }
        contentContainerStyle={visibleNews.length === 0 ? styles.emptyListContainer : undefined}
      />
    </View>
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
  headerContainer: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: "#fff",
    borderBottomWidth: 1,
    borderBottomColor: "#E5E7EB",
  },
  listHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: theme.colors.primary,
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 8,
  },
  backBtn: {
    padding: 8,
  },
  listHeaderTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: 'white',
  },
  headerTitleContainer: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  searchInputContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F3F4F6",
    borderRadius: 8,
    paddingHorizontal: 12,
  },
  searchInput: {
    flex: 1,
    paddingVertical: 10,
    fontSize: 14,
    color: theme.colors.text,
  },
  searchBtn: {
    padding: 8,
  },
  searchIcon: {
    fontSize: 18,
  },
  closeSearchBtn: {
    padding: 8,
  },
  closeSearchIcon: {
    fontSize: 18,
    fontWeight: "bold",
  },
  centerContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  emptyContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingVertical: 40,
  },
  emptyText: {
    fontSize: 16,
    color: theme.colors.muted,
    fontWeight: "500",
  },
  emptyListContainer: {
    flexGrow: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  footerLoadingContainer: {
    paddingVertical: 16,
    justifyContent: "center",
    alignItems: "center",
  },
});
