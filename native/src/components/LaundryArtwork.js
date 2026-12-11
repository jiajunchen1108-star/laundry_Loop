// Draws the laundry room and washer illustrations for each state.
import { Image, StyleSheet, View } from "react-native";
import { drumLightArtwork, roomArtwork, washerArtwork } from "../data/artwork";
import { getWasherDotColor } from "./StatusBadge";

function artworkFrame(x, y, width, height, artWidth, artHeight) {
  return {
    position: "absolute",
    left: `${100 * x / artWidth}%`,
    top: `${100 * y / artHeight}%`,
    width: `${100 * width / artWidth}%`,
    height: `${100 * height / artHeight}%`,
  };
}

const glassCenters = { "01": 57, "02": 165, "03": 273 };
const singleGlass = artworkFrame(26.644, 45.22, 49.352, 50.592, 120, 135);
const knownStatuses = ["Available", "Washing", "Awaiting pickup"];

export function LaundryArtwork({ roomWashers, washerId, status, language, style }) {
  const room = Array.isArray(roomWashers);
  const machines = room
    ? roomWashers.filter(w => w && Object.hasOwn(glassCenters, w.washerId) && knownStatuses.includes(w.status))
    : [];
  const washingIds = room
    ? machines.filter(w => w.status === "Washing").map(w => w.washerId)
    : status === "Washing" && washerId ? [washerId] : [];
  const zh = language === "zh";
  const singleName = zh ? "洗衣机" : "Washer";
  const numberedName = zh ? `${washerId} 号洗衣机` : `Washer ${washerId}`;
  const roomName = zh ? "洗衣房示意图" : "Laundry room illustration";
  const name = room ? roomName : washerId ? numberedName : singleName;
  const description = washingIds.length
    ? (zh ? `${washingIds.join("、")} 号机洗涤中，舱灯已亮` : `Washing: ${washingIds.join(", ")}. Drum light on.`)
    : (zh ? "舱灯熄灭" : "Drum lights off.");

  return (
    <View accessible accessibilityRole="image" accessibilityLabel={`${name}. ${description}`} style={[style, room ? styles.roomFrame : styles.singleFrame]}>
      <Image accessible={false} source={room ? roomArtwork : washerArtwork} resizeMode="contain" style={styles.base} />
      {machines.map(w => {
        const lamp = artworkFrame(glassCenters[w.washerId] + 29.45, 43.45, 6.7, 6.7, 330, 124);
        return (
          <View key={w.washerId} testID={`panel-light-${w.washerId}`} style={[lamp, styles.lamp, { backgroundColor: getWasherDotColor(w) }]}>
            <View style={styles.reflection} />
          </View>
        );
      })}
      {washingIds.map(id => (
        <Image key={id} accessible={false} testID={`drum-light-${id}`} source={drumLightArtwork} resizeMode="stretch"
          style={room ? artworkFrame(glassCenters[id] - 19.2, 61.1, 38.4, 38.4, 330, 124) : singleGlass} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  roomFrame: { aspectRatio: 330 / 124 },
  singleFrame: { aspectRatio: 120 / 135 },
  base: { position: "absolute", top: 0, left: 0, width: "100%", height: "100%" },
  lamp: { borderRadius: 99 },
  reflection: { position: "absolute", left: "19%", top: "14%", width: "34%", height: "24%", borderRadius: 99, backgroundColor: "rgba(255,255,255,.66)" },
});
