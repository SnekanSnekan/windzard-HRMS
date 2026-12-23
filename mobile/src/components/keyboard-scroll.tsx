// Copied unchanged from the Enterprise app's components/keyboard-scroll.tsx (commit c0679c14).
import { useEffect, useRef, type ComponentRef, type ReactNode } from 'react';
import {
  Keyboard,
  KeyboardAvoidingView,
  ScrollView,
  TextInput,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

// D-193: the keyboard never hides the box being typed in. Android draws edge to edge, so the window
// no longer shrinks for the keyboard: this view makes room for it (padding), and when the keyboard
// has opened, scrolls the focused box up into the space left. Every screen that scrolls and takes
// typing uses this in place of a bare ScrollView (ScreenFrame, the sign-in screens, Profile).

/** Space kept above the focused box, so its label shows too. */
const ABOVE = 96;

type Measurable = {
  measureLayout: (
    relativeTo: unknown,
    onSuccess: (x: number, y: number, width: number, height: number) => void,
    onFail?: () => void,
  ) => void;
};

export function KeyboardScroll({
  children,
  contentContainerStyle,
}: {
  children: ReactNode;
  contentContainerStyle?: StyleProp<ViewStyle>;
}) {
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);

  useEffect(() => {
    const sub = Keyboard.addListener('keyboardDidShow', () => {
      const box = TextInput.State.currentlyFocusedInput() as unknown as Measurable | null;
      const view = scroll.current as
        (ComponentRef<typeof ScrollView> & { getInnerViewRef?: () => unknown }) | null;
      if (!box || !view) return;
      const inner = view.getInnerViewRef?.() ?? view;
      try {
        box.measureLayout(
          inner,
          (_x, y) => view.scrollTo({ y: Math.max(0, y - ABOVE), animated: true }),
          () => undefined,
        );
      } catch {
        // the box is not inside this view (a sheet or another layer): nothing to scroll
      }
    });
    return () => sub.remove();
  }, []);

  return (
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
      <ScrollView
        ref={scroll}
        contentContainerStyle={contentContainerStyle}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
      >
        {children}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
