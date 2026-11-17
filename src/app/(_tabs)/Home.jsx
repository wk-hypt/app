import { Dimensions, Image, View } from "react-native";
import { appStyles } from "../styles/style";

const { width, height } = Dimensions.get("window");

export default function HomeScreen() {
  return (
    <View style={appStyles.container}>
      <View style={appStyles.topBox}> {/* the top bar for the title */} 
        <Image 
        source={require("@/assets/images/logo.png")} 
        style={appStyles.logo} 
        resizeMode="contain" />
      </View>
        
        <View style={appStyles.column}>

        </View>
    </View>
  );
}

