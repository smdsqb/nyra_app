/**
 * MiniMap — OpenStreetMap snippet for a location (fall alerts, live location).
 * No Google Maps key needed: Leaflet tiles on native (webview), iframe on web.
 */

import React, { useMemo } from "react";
import { Platform, StyleSheet, View } from "react-native";
import { WebView } from "react-native-webview";
import { radius } from "../theme/tokens";
import { Text, useTheme } from "../theme/ui";

export function MiniMap({
  lat,
  lng,
  label,
  height = 180,
}: {
  lat: number;
  lng: number;
  label?: string;
  height?: number;
}) {
  const p = useTheme();

  const html = useMemo(
    () => `<!DOCTYPE html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"/>
<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css"/>
<style>html,body,#m{height:100%;margin:0;background:#eef2f6}.pin{font-size:22px}</style></head>
<body><div id="m"></div>
<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
<script>
var map=L.map('m',{zoomControl:false,attributionControl:false}).setView([${lat},${lng}],16);
L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png').addTo(map);
L.marker([${lat},${lng}],{icon:L.divIcon({className:'pin',html:'\\uD83D\\uDCCD',iconSize:[28,28],iconAnchor:[14,28]})}).addTo(map);
</script></body></html>`,
    [lat, lng],
  );

  return (
    <View
      accessibilityLabel={label ? `Map: ${label}` : `Map showing latitude ${lat.toFixed(4)}, longitude ${lng.toFixed(4)}`}
      style={[s.wrap, { height, backgroundColor: p.surface, borderColor: p.border }]}
    >
      {Platform.OS === "web" ? (
        <iframe
          title="Location map"
          src={`https://www.openstreetmap.org/export/embed.html?bbox=${lng - 0.004}%2C${lat - 0.003}%2C${lng + 0.004}%2C${lat + 0.003}&layer=mapnik&marker=${lat}%2C${lng}`}
          style={{ width: "100%", height: "100%", border: "none", borderRadius: radius.md }}
        />
      ) : (
        <WebView
          source={{ html }}
          style={StyleSheet.absoluteFill}
          originWhitelist={["*"]}
          javaScriptEnabled
          scrollEnabled={false}
        />
      )}
      {label ? (
        <View style={[s.label, { backgroundColor: p.card, borderColor: p.border }]}>
          <Text variant="caption" numberOfLines={1}>
            {"📍 "}
            {label}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  wrap: {
    borderRadius: radius.md,
    borderWidth: 1,
    overflow: "hidden",
    marginHorizontal: 16,
    marginBottom: 12,
  },
  label: {
    position: "absolute",
    left: 10,
    bottom: 10,
    borderRadius: radius.sm,
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 4,
    maxWidth: "85%",
  },
});
