import backImg from "@/assets/images/tarumt_logo.png";
import { ImageBackground, StyleSheet, Text, View } from "react-native";

export default function Index() {
  return (
    <View style={styles.container}>
      <ImageBackground
        source={backImg}
        resizeMode="cover"
        style={styles.image}
      >
        <Text style={styles.text}>TARUMT Arena Parking App</Text>
      </ImageBackground>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  text: {
    color: "white",
    fontSize: 20,
    fontWeight: "bold",
    textAlign: "center"
  },
  image: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    width: "100%",
    height: "20%",
  },
});
