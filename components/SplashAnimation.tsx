import React, { useEffect } from "react";
import { View, StyleSheet, Dimensions, Platform } from "react-native";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withSequence,
  withDelay,
  runOnJS,
  Easing,
  interpolate,
} from "react-native-reanimated";
import Colors from "@/constants/colors";

const { width, height } = Dimensions.get("window");

interface SplashAnimationProps {
  onFinish: () => void;
}

export function SplashAnimation({ onFinish }: SplashAnimationProps) {
  const logoScale = useSharedValue(0.3);
  const logoOpacity = useSharedValue(0);
  const logoRotate = useSharedValue(-30);
  const titleOpacity = useSharedValue(0);
  const titleTranslateY = useSharedValue(30);
  const subtitleOpacity = useSharedValue(0);
  const subtitleTranslateY = useSharedValue(20);
  const ringScale = useSharedValue(0);
  const ringOpacity = useSharedValue(0);
  const pulseScale = useSharedValue(1);
  const fadeOut = useSharedValue(1);

  useEffect(() => {
    ringScale.value = withTiming(1.2, { duration: 800, easing: Easing.out(Easing.cubic) });
    ringOpacity.value = withSequence(
      withTiming(0.6, { duration: 400 }),
      withDelay(1600, withTiming(0, { duration: 400 }))
    );

    logoScale.value = withDelay(200, withSequence(
      withTiming(1.15, { duration: 600, easing: Easing.out(Easing.back(2)) }),
      withTiming(1, { duration: 300, easing: Easing.inOut(Easing.cubic) })
    ));
    logoOpacity.value = withDelay(200, withTiming(1, { duration: 500 }));
    logoRotate.value = withDelay(200, withTiming(0, { duration: 800, easing: Easing.out(Easing.cubic) }));

    titleOpacity.value = withDelay(700, withTiming(1, { duration: 500 }));
    titleTranslateY.value = withDelay(700, withTiming(0, { duration: 500, easing: Easing.out(Easing.cubic) }));

    subtitleOpacity.value = withDelay(1000, withTiming(1, { duration: 500 }));
    subtitleTranslateY.value = withDelay(1000, withTiming(0, { duration: 500, easing: Easing.out(Easing.cubic) }));

    pulseScale.value = withDelay(1200, withSequence(
      withTiming(1.05, { duration: 400 }),
      withTiming(1, { duration: 400 })
    ));

    fadeOut.value = withDelay(2800, withTiming(0, { duration: 500 }, (finished) => {
      if (finished) {
        runOnJS(onFinish)();
      }
    }));
  }, []);

  const logoAnimatedStyle = useAnimatedStyle(() => ({
    transform: [
      { scale: logoScale.value * pulseScale.value },
      { rotate: `${logoRotate.value}deg` },
    ],
    opacity: logoOpacity.value,
  }));

  const ringAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: ringScale.value }],
    opacity: ringOpacity.value,
  }));

  const titleAnimatedStyle = useAnimatedStyle(() => ({
    opacity: titleOpacity.value,
    transform: [{ translateY: titleTranslateY.value }],
  }));

  const subtitleAnimatedStyle = useAnimatedStyle(() => ({
    opacity: subtitleOpacity.value,
    transform: [{ translateY: subtitleTranslateY.value }],
  }));

  const containerAnimatedStyle = useAnimatedStyle(() => ({
    opacity: fadeOut.value,
  }));

  return (
    <Animated.View style={[styles.container, containerAnimatedStyle]}>
      <View style={styles.content}>
        <View style={styles.logoContainer}>
          <Animated.View style={[styles.ring, ringAnimatedStyle]} />
          <Animated.View style={[styles.logoWrapper, logoAnimatedStyle]}>
            <View style={styles.logoCircle}>
              <View style={styles.logoLeft}>
                <Animated.Text style={styles.logoLetterV}>V</Animated.Text>
              </View>
              <View style={styles.logoRight}>
                <Animated.Text style={styles.logoLetterF}>F</Animated.Text>
              </View>
            </View>
          </Animated.View>
        </View>

        <Animated.Text style={[styles.title, titleAnimatedStyle]}>
          VIER_AI
        </Animated.Text>

        <Animated.Text style={[styles.subtitle, subtitleAnimatedStyle]}>
          AI Operations Platform
        </Animated.Text>

        <Animated.Text style={[styles.org, subtitleAnimatedStyle]}>
          Mahila Samaj Kalyan Kendra
        </Animated.Text>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
    justifyContent: "center",
    alignItems: "center",
  },
  content: {
    alignItems: "center",
    gap: 16,
  },
  logoContainer: {
    width: 140,
    height: 140,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 8,
  },
  ring: {
    position: "absolute",
    width: 160,
    height: 160,
    borderRadius: 80,
    borderWidth: 2,
    borderColor: Colors.primary,
  },
  logoWrapper: {
    width: 120,
    height: 120,
  },
  logoCircle: {
    width: 120,
    height: 120,
    borderRadius: 60,
    overflow: "hidden",
    flexDirection: "row",
    borderWidth: 3,
    borderColor: "#CBD5E1",
  },
  logoLeft: {
    flex: 1,
    backgroundColor: Colors.primary,
    justifyContent: "center",
    alignItems: "center",
  },
  logoRight: {
    flex: 1,
    backgroundColor: Colors.secondary,
    justifyContent: "center",
    alignItems: "center",
  },
  logoLetterV: {
    fontSize: 36,
    fontFamily: "Inter_700Bold",
    color: "#FFFFFF",
    marginLeft: 8,
  },
  logoLetterF: {
    fontSize: 36,
    fontFamily: "Inter_700Bold",
    color: "#FFFFFF",
    marginRight: 8,
  },
  title: {
    fontSize: 36,
    fontFamily: "Inter_700Bold",
    color: Colors.text,
    letterSpacing: 4,
  },
  subtitle: {
    fontSize: 14,
    fontFamily: "Inter_500Medium",
    color: Colors.textSecondary,
    letterSpacing: 2,
    textTransform: "uppercase",
  },
  org: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    color: Colors.textMuted,
    letterSpacing: 1,
    marginTop: 4,
  },
});
