import { Jersey10_400Regular, useFonts } from '@expo-google-fonts/jersey-10';
import { SafeAreaProvider, SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { PictureStage, useReducedMotion } from './src/Arcade';
import { FlipGrid } from './src/FlipGrid';
import { useTurnSound } from './src/useTurnSound';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator, Animated, Easing, Image, Platform, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions,
} from 'react-native';
import decks from './src/decks';
import preferred from './src/data/frames.json';
import { colorDeck } from './src/palette';
import images from './src/images';
import { loadState, saveState } from './src/storage';
import { speak, stopSpeaking } from './src/speech';
import {
  NEW_PER_DAY, RETRY_GAP, buildOptions, bumpStat, freshLangState, gradeWord, planQueue, summarize,
} from './src/study';
import { colors, fonts } from './src/theme';

const languages = [
  { code: 'ja', name: 'Japanese', native: '日本語', flag: 'jp' },
  { code: 'es', name: 'Spanish', native: 'Español', flag: 'es' },
];
const names = { ja: 'Japanese', es: 'Spanish' };
const letters = ['A', 'B', 'C', 'D'];

function isHovered(state) {
  return state.hovered === true;
}

function Flag({ kind }) {
  if (kind === 'jp') {
    return (
      <View style={[styles.flag, styles.flagCenter]}>
        <View style={styles.flagSun} />
      </View>
    );
  }
  return (
    <View style={[styles.flag, styles.flagClip]}>
      <View style={[styles.flagStripe, { flex: 1, backgroundColor: '#b3413f' }]} />
      <View style={[styles.flagStripe, { flex: 2, backgroundColor: '#edbd58' }]} />
      <View style={[styles.flagStripe, { flex: 1, backgroundColor: '#b3413f' }]} />
    </View>
  );
}

function OptionButton({ letter, reduced, text, subtext, state, disabled, narrow, onPress, onSpeak, shakeKey }) {
  const [scale] = useState(() => new Animated.Value(1));
  const [shake] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (!reduced && state === 'correct') {
      Animated.sequence([
        Animated.spring(scale, { toValue: 1.035, speed: 24, bounciness: 14, useNativeDriver: true }),
        Animated.spring(scale, { toValue: 1, speed: 20, bounciness: 10, useNativeDriver: true }),
      ]).start();
    }
  }, [state, scale, reduced]);

  useEffect(() => {
    if (!reduced && shakeKey > 0 && state === 'incorrect') {
      Animated.sequence([
        Animated.timing(shake, { toValue: 1, duration: 55, useNativeDriver: true }),
        Animated.timing(shake, { toValue: -1, duration: 70, useNativeDriver: true }),
        Animated.timing(shake, { toValue: 0.6, duration: 65, useNativeDriver: true }),
        Animated.timing(shake, { toValue: -0.4, duration: 60, useNativeDriver: true }),
        Animated.timing(shake, { toValue: 0, duration: 55, useNativeDriver: true }),
      ]).start();
    }
  }, [shakeKey, state, shake, reduced]);

  const translateX = shake.interpolate({ inputRange: [-1, 1], outputRange: [-7, 7] });

  function pressIn() {
    if (disabled || reduced) return;
    Animated.spring(scale, { toValue: 0.96, speed: 30, bounciness: 0, useNativeDriver: true }).start();
  }

  function pressOut() {
    if (disabled || reduced) return;
    Animated.spring(scale, { toValue: 1, speed: 30, bounciness: 8, useNativeDriver: true }).start();
  }

  return (
    <Animated.View style={[styles.optionWrap, narrow && { flexBasis: '42%' }, { transform: [{ translateX }, { scale }] }]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={subtext ? `${text} ${subtext}` : text}
        disabled={disabled}
        onPress={onPress}
        onPressIn={pressIn}
        onPressOut={pressOut}
        style={(press) => [
          styles.option,
          press.pressed && { backgroundColor: colors.lime },
          narrow && { paddingVertical: 11, minHeight: 64 },
          !disabled && isHovered(press) && styles.optionHover,
          state === 'correct' && styles.optionCorrect,
          state === 'incorrect' && styles.optionIncorrect,
        ]}
      >
        <Text style={styles.letter}>{letter}</Text>
        <Text style={[styles.optionText, narrow && { fontSize: 16 }]} >{text}</Text>
        {subtext ? (
          <Text style={styles.optionSubtext}>{subtext}</Text>
        ) : null}
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Play pronunciation: ${text}`}
        onPress={onSpeak}
        hitSlop={7}
        style={({ pressed }) => [styles.optionSpeaker, pressed && { opacity: 0.5 }]}
      >
        <Image source={require('./assets/pixels/speaker.png')} style={styles.soundIcon} />
      </Pressable>
    </Animated.View>
  );
}

function ClozeText({ cloze, style }) {
  if (!cloze) return null;
  const parts = cloze.split('＿＿');
  return (
    <Text style={style}>
      {parts.map((part, index) => (
        <Text key={index}>
          {part}
          {index < parts.length - 1 && <Text style={styles.blank}>＿＿</Text>}
        </Text>
      ))}
    </Text>
  );
}

export default function App() {
  const [ready, error] = useFonts({ Jersey10_400Regular });
  const [initialState, setInitialState] = useState(null);
  const [loadError, setLoadError] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    loadState().then(data => {
      if (!cancelled) setInitialState(data);
    }).catch(err => {
      console.warn('Unable to read WordLoop progress', err);
      if (!cancelled) setLoadError(true);
    });
    return () => { cancelled = true; };
  }, [attempt]);

  if (!ready && !error) return null;
  return (
    <SafeAreaProvider>
      <SafeAreaView style={styles.page} edges={['left', 'right', 'bottom']}>
        <SafeAreaView edges={['top']} style={{ backgroundColor: colors.blue }} />
        {initialState !== null ? <Practice initialState={initialState} /> : (
          <View style={styles.loadingScreen}>
            {loadError ? <>
              <Text style={styles.storageMessage}>Could not load your saved progress. Your data has not been overwritten.</Text>
              <Pressable accessibilityRole="button" style={styles.completeButton}
                onPress={() => { setLoadError(false); setAttempt(n => n + 1); }}>
                <Text style={styles.completeButtonText}>Try again</Text>
              </Pressable>
            </> : <>
              <ActivityIndicator color={colors.blue} />
              <Text style={styles.storageMessage}>Loading your progress…</Text>
            </>}
          </View>
        )}
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

function HeaderSection({ wide, open, reduced, children }) {
  const [opacity] = useState(() => new Animated.Value(0));
  const [y] = useState(() => new Animated.Value(-6));

  // Let Yoga lay out the panel at its natural full height. Animating a
  // parent height measured from its own clipped child caused the partial
  // iOS Language panel and expensive re-layouts on every Today frame.
  useLayoutEffect(() => {
    if (wide || !open) return undefined;
    opacity.setValue(reduced ? 1 : 0);
    y.setValue(reduced ? 0 : -6);
    if (reduced) return undefined;
    const enter = Animated.parallel([
      Animated.timing(opacity, { toValue: 1, duration: 120, useNativeDriver: true }),
      Animated.timing(y, { toValue: 0, duration: 120, useNativeDriver: true }),
    ]);
    enter.start();
    return () => enter.stop();
  }, [wide, open, reduced, opacity, y]);

  if (wide) return children;
  if (!open) return null;
  return (
    <Animated.View style={[styles.headerSection, { opacity, transform: [{ translateY: y }] }]}>
      {children}
    </Animated.View>
  );
}

function Practice({ initialState }) {
  const reduced = useReducedMotion();
  const { width: windowWidth, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const width = windowWidth - insets.left - insets.right;
  const usableHeight = height - insets.top - insets.bottom;
  // Size to the active window so Split View and Stage Manager work without a remount.
  const wide = width >= 960 && width > usableHeight;
  const largeText = width >= 600;
  const tabletColumn = !wide && largeText;
  const imageHeight = tabletColumn
    ? Math.max(200, Math.min(500, usableHeight - 590, width * 0.58))
    : Math.max(128, Math.min(300, usableHeight - 460, width * 0.76));
  const narrow = width <= 390;
  const practiceTop = tabletColumn
    ? Math.min(122, Math.max(20, (usableHeight - imageHeight - 536) / 2))
    : 12 + Math.min(48, Math.max(0, (usableHeight - 780) * 0.3));

  const [saved, setSaved] = useState(initialState);
  const savedRef = useRef(initialState);
  const [saveError, setSaveError] = useState(false);
  const [language, setLanguage] = useState(initialState.language === 'es' ? 'es' : 'ja');
  const [panel, setPanel] = useState(null);
  const languagesExpanded = panel === 'languages';
  const progressExpanded = panel === 'progress';
  const [mode, setMode] = useState('new');
  const waveRef = useRef(null);
  const pageRef = useRef(null);
  const turnDuration = 840;
  const [turn] = useState(() => new Animated.Value(0));
  const chime = useTurnSound();
  const [answered, setAnswered] = useState(null);
  const [retryCard, setRetryCard] = useState(null);
  const [roundKey, setRoundKey] = useState(0);
  const [retryQueues, setRetryQueues] = useState({ new: [], review: [] });
  const [shakeKey, setShakeKey] = useState(0);
  const [lastWord, setLastWord] = useState(null);
  const [showPrev, setShowPrev] = useState(false);
  const lastShownKey = useRef(null);

  const deck = decks[language];
  const frames = useMemo(() => colorDeck(deck, preferred), [deck]);
  const isJa = language === 'ja';
  const byWord = useMemo(() => {
    const map = new Map();
    for (const word of deck) map.set(word.word, word);
    return map;
  }, [deck]);
  const state = saved[language] ?? freshLangState();
  const stats = summarize(deck, state);
  const queue = planQueue(deck, state, retryQueues[mode], undefined, mode);
  const headWord = queue.length ? deck.find(word => word.id === queue[0]) : undefined;
  const currentWord = answered?.word ?? retryCard?.word ?? headWord;

  const freshOptions = useMemo(
    () => (headWord ? buildOptions(headWord, deck) : []),
    [headWord, deck],
  );
  const options = answered?.options ?? retryCard?.options ?? freshOptions;

  const persist = useCallback((next) => {
    saveState(next).then(() => {
      if (savedRef.current === next) setSaveError(false);
    }).catch(error => {
      console.warn('Unable to save WordLoop progress', error);
      if (savedRef.current === next) setSaveError(true);
    });
  }, []);

  const update = useCallback((updater) => {
    // Do not perform I/O in a React state updater (which React may replay).
    const next = updater(savedRef.current);
    savedRef.current = next;
    setSaved(next);
    persist(next);
  }, [persist]);

  function choose(index) {
    if (answered) return;
    const word = retryCard?.word ?? headWord;
    if (!word) return;
    const correct = options[index] === word.word;
    const spoken = isJa && word.wordHiragana ? word.wordHiragana : word.word;
    const isRetry = !!retryCard;

    if (correct && !reduced) chime.prepare();
    turn.setValue(0);
    setAnswered({ word, options, index, correct, missed: isRetry || !correct });
    speak(spoken, language);
    if (!correct) setShakeKey(key => key + 1);

    if (!isRetry) {
      // 首次作答：记录对错、进度与统计
      setRetryQueues(prev => {
        const rest = prev[mode]
          .filter(item => item.id !== word.id)
          .map(item => ({ ...item, skip: item.skip - 1 }));
        return {
          ...prev,
          [mode]: correct ? rest : [...rest, { id: word.id, skip: RETRY_GAP }],
        };
      });
      update(prev => {
        const langState = prev[language] ?? freshLangState();
        let nextState = gradeWord(langState, word.id, correct);
        nextState = bumpStat(nextState, word.id, correct ? 'correct' : 'wrong');
        return { ...prev, language, [language]: nextState };
      });
      if (!correct) setRetryCard({ word, options });
      return;
    }

    // 答错后的补选：直到选对才进入下一题；补选正确不计入正确、不改动记忆曲线
    if (!correct) {
      update(prev => {
        const langState = prev[language] ?? freshLangState();
        return { ...prev, language, [language]: bumpStat(langState, word.id, 'wrong') };
      });
    }
  }

  function switchMode(nextMode) {
    setPanel(null);
    if (nextMode === mode) return;
    turn.setValue(0);
    setAnswered(null);
    setRetryCard(null);
    setShowPrev(false);
    setLastWord(null);
    setRoundKey(key => key + 1);
    setMode(nextMode);
  }

  function switchLanguage(code) {
    if (code === language || !decks[code]) return;
    stopSpeaking();
    turn.setValue(0);
    setAnswered(null);
    setRetryCard(null);
    setShowPrev(false);
    setLastWord(null);
    setRetryQueues({ new: [], review: [] });
    setRoundKey(key => key + 1);
    setLanguage(code);
    update(prev => ({
      ...prev,
      language: code,
      [code]: prev[code] ?? freshLangState(),
    }));
  }

  const [feedbackShift] = useState(() => new Animated.Value(6));
  const [overlayOpacity] = useState(() => new Animated.Value(0));
  const [cardOpacity] = useState(() => new Animated.Value(1));
  const [cardY] = useState(() => new Animated.Value(0));
  const viewKey = showPrev && lastWord
    ? 'prev'
    : currentWord
      ? `${language}:${mode}:${reduced ? currentWord.id : 'practice'}`
      : 'complete';

  // 题目/回顾/完成视图切换时的淡入上移过渡
  useEffect(() => {
    cardOpacity.setValue(0);
    cardY.setValue(reduced ? 0 : 15);
    Animated.parallel([
      Animated.timing(cardOpacity, { toValue: 1, duration: 220, useNativeDriver: true }),
      Animated.timing(cardY, { toValue: 0, duration: 220, useNativeDriver: true }),
    ]).start();
  }, [viewKey, cardOpacity, cardY, reduced]);

  // 每展示一道新题，统计该词“展示次数”
  useEffect(() => {
    if (answered || retryCard || !headWord) return;
    const key = `${language}:${mode}:${roundKey}:${headWord.id}`;
    if (lastShownKey.current === key) return;
    lastShownKey.current = key;
    update(prev => {
      const langState = prev[language] ?? freshLangState();
      return { ...prev, language, [language]: bumpStat(langState, headWord.id, 'shown') };
    });
  }, [answered, retryCard, headWord, language, mode, roundKey, update]);

  // 每次进入答题反馈时播放入场动画（同一题的补选不重复播放）
  useEffect(() => {
    if (!answered) return undefined;
    feedbackShift.setValue(reduced ? 0 : 8);
    overlayOpacity.setValue(0);
    Animated.parallel([
      Animated.timing(feedbackShift, { toValue: 0, duration: 180, useNativeDriver: true }),
      Animated.timing(overlayOpacity, { toValue: 1, duration: 200, useNativeDriver: true }),
    ]).start();
    return undefined;
  }, [answered, feedbackShift, overlayOpacity, reduced]);

  // Keep the current question mounted until the last tile has landed.
  const flipping = !!(answered?.correct && headWord && !reduced);
  useEffect(() => {
    if (!answered) return;
    const exit = flipping
      ? Animated.timing(turn, { toValue: 1, duration: turnDuration, easing: Easing.linear, useNativeDriver: true })
      : Animated.timing(overlayOpacity, { toValue: 0, duration: 150, useNativeDriver: true });
    let stopSound;
    const deadline = Date.now() + 2100;
    let timer = setTimeout(function begin() {
      if (flipping && !waveRef.current && Date.now() < deadline) {
        timer = setTimeout(begin, 16);
        return;
      }
      if (flipping) {
        waveRef.current?.start(turnDuration);
        stopSound = chime.play();
      }
      exit.start(({ finished }) => {
        if (!finished) return;
        if (answered.correct) {
          setLastWord(answered.word);
          setRetryCard(null);
          setRoundKey(key => key + 1);
        }
        setAnswered(null);
      });
    }, answered.correct ? 750 : 850);
    return () => {
      clearTimeout(timer);
      stopSound?.();
      exit.stop();
    };
  }, [answered, chime, flipping, overlayOpacity, turn]);

  useEffect(() => {
    if (Platform.OS !== 'web') return undefined;
    function onKeyDown(event) {
      if (event.repeat || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      if (event.key === 'Escape' && panel) {
        setPanel(null);
        return;
      }
      if (answered || showPrev) return;
      const index = letters.indexOf(event.key.toUpperCase());
      const word = retryCard?.word ?? headWord;
      if (word && index !== -1 && index < options.length) {
        event.preventDefault();
        choose(index);
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const edgePad = wide ? 24 : 16;
  const recapSentence = lastWord
    ? (isJa && lastWord.clozeHiragana
      ? lastWord.clozeHiragana.split('＿＿').join(lastWord.wordHiragana ?? lastWord.word)
      : lastWord.sentence)
    : '';
  const recapRomaji = lastWord && isJa && lastWord.clozeRomaji
    ? lastWord.clozeRomaji.split('＿＿').join(lastWord.wordRomaji ?? '').replace(/\s+/g, ' ').trim()
    : '';
  const newRemaining = Math.max(0, NEW_PER_DAY - stats.newDone);
  const hasNew = newRemaining > 0 && stats.unseen > 0;
  let complete = { title: 'All done for today', note: 'Come back tomorrow for your next reviews.' };
  if (mode === 'new') {
    if (stats.unseen === 0 && stats.due === 0) {
      complete = { title: 'Deck mastered', note: 'You have learned every word in this deck.' };
    } else if (stats.due > 0) {
      complete = {
        title: stats.unseen === 0 ? 'Deck mastered, reviews due' : 'New words done for today',
        note: `${stats.due} review${stats.due === 1 ? '' : 's'} due now.`,
        action: { label: 'Start review →', mode: 'review' },
      };
    }
  } else if (stats.due === 0) {
    if (hasNew) {
      complete = {
        title: 'Reviews caught up',
        note: `${newRemaining} new words left for today.`,
        action: { label: 'Learn new words →', mode: 'new' },
      };
    } else if (stats.unseen === 0) {
      complete = { title: 'Deck mastered', note: 'You have learned every word in this deck.' };
    }
  }

  function renderQuestion(word, choices, feedback, incoming = false) {
    return (
      <>
        <View style={[styles.media, wide && styles.mediaRow, styles.question]}>
          <View style={wide && styles.stageWide}>
            <PictureStage source={images[word.image]} height={wide ? 296 : imageHeight}
              reduced={reduced || incoming} color={frames[word.image]} correct={feedback?.correct}>
              {feedback && (
                <Animated.View
                  accessibilityLiveRegion="polite"
                  style={[styles.answerOverlay, { opacity: overlayOpacity }]}
                >
                  <Animated.Text style={[
                    styles.verdict, !feedback.correct && { backgroundColor: colors.incorrectBg },
                    { transform: [{ translateY: feedbackShift }] },
                  ]}>
                    {feedback.correct ? 'CORRECT!' : 'TRY AGAIN'}
                  </Animated.Text>
                  <Text style={[styles.overlayWord, { fontSize: wide ? 28 : 26 }]}>
                    {isJa ? (feedback.word.wordHiragana ?? feedback.word.word) : feedback.word.word}
                  </Text>
                  {isJa && feedback.word.wordRomaji ? (
                    <Text style={styles.overlayRomaji}>{feedback.word.wordRomaji}</Text>
                  ) : null}
                  <Text style={styles.overlayMeaning}>
                    {feedback.word.meaning
                      ? feedback.word.meaning[0].toUpperCase() + feedback.word.meaning.slice(1)
                      : ''}
                  </Text>
                </Animated.View>
              )}
            </PictureStage>
          </View>
          <View style={[styles.promptPanel, wide ? styles.promptPanelWide : { padding: 12 }]}>
            <ClozeText
              cloze={isJa && word.clozeHiragana ? word.clozeHiragana : word.cloze}
              style={[
                styles.promptText,
                { fontSize: largeText ? 23 : 18, lineHeight: largeText ? 36 : 28 },
              ]}
            />
            {isJa && word.clozeRomaji ? (
              <ClozeText
                cloze={word.clozeRomaji}
                style={[
                  styles.promptRomaji,
                  { fontSize: largeText ? 15.5 : 13, lineHeight: largeText ? 24 : 20 },
                ]}
              />
            ) : null}
            {word.translation ? (
              <>
                <View style={[styles.promptDivider, !wide && { marginVertical: 7 }]} />
                <Text
                  style={[
                    styles.translationText,
                    { fontSize: largeText ? 15 : 13.5, lineHeight: largeText ? 22 : 19 },
                  ]}
                >
                  {word.translation}
                </Text>
              </>
            ) : null}
          </View>
        </View>

        <View style={[styles.options, narrow && { gap: 12 }]}>
          {choices.map((option, index) => {
            const state = !feedback
              ? 'idle'
              : option === word.word
                ? 'correct'
                : feedback.index === index
                  ? 'incorrect'
                  : 'idle';
            const info = byWord.get(option);
            const primary = isJa ? (info?.wordHiragana ?? option) : option;
            const secondary = isJa ? (info?.wordRomaji ?? '') : '';
            return (
              <OptionButton
                key={option}
                letter={letters[index]}
                reduced={reduced}
                text={primary}
                subtext={secondary}
                state={state}
                disabled={!!answered}
                narrow={!wide && usableHeight < 760}
                onPress={() => choose(index)}
                onSpeak={() => speak(isJa && info?.wordHiragana ? info.wordHiragana : option, language)}
                shakeKey={shakeKey}
              />
            );
          })}
        </View>
      </>
    );
  }

  return (
    <View style={styles.page}>
      <StatusBar style="light" />
      <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent}>
        <View style={[styles.masthead, !wide && { borderBottomWidth: 0 }, { paddingHorizontal: Math.max(edgePad, (width - 1020) / 2) }]}>
          <View style={styles.brand}>
            <Image source={require('./assets/pixels/logo.png')} style={styles.logo} />
            <Text style={[styles.brandText, width < 360 && { fontSize: 26 }]}>
              wordloop<Text style={styles.period}>.</Text>
            </Text>
          </View>
          {wide ? <Text style={styles.mastheadNote}>Vocabulary practice</Text> : (
            <View style={styles.mobileTools}>
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ expanded: languagesExpanded }}
                onPress={() => setPanel(languagesExpanded ? null : 'languages')}
                style={({ pressed }) => [styles.toolButton, pressed && { opacity: 0.65 }]}
              >
                <Text style={[styles.toolText, languagesExpanded && { color: colors.lime }]}>{names[language]} {languagesExpanded ? '▴' : '▾'}</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ expanded: progressExpanded }}
                onPress={() => setPanel(progressExpanded ? null : 'progress')}
                style={({ pressed }) => [styles.toolButton, pressed && { opacity: 0.65 }]}
              >
                <Text style={[styles.toolText, progressExpanded && { color: colors.lime }]}>Today {progressExpanded ? '▴' : '▾'}</Text>
              </Pressable>
            </View>
          )}
        </View>

        {saveError && (
          <Pressable accessibilityRole="button" accessibilityLiveRegion="polite"
            style={styles.saveWarning} onPress={() => persist(savedRef.current)}>
            <Text style={styles.storageMessage}>Progress could not be saved. Tap to retry.</Text>
          </Pressable>
        )}
        <View style={[styles.layout, wide && styles.layoutWide, wide && { paddingTop: Math.max(16, Math.min(100, (usableHeight - 700) / 2)) }]}>
          <View style={wide ? styles.sidebar : styles.headerExtension}>
            {wide && <Text style={styles.eyebrow}>Your languages</Text>}
            <HeaderSection wide={wide} open={languagesExpanded} reduced={reduced}>
              <View style={[styles.languages, !wide && width >= 420 && styles.languageRow]}>
                {languages.map(item => {
                  const active = item.code === language;
                  return (
                    <Pressable
                      key={item.code}
                      accessibilityRole="button"
                      accessibilityState={{ selected: active }}
                      onPress={() => { switchLanguage(item.code); setPanel(null); }}
                      style={(state) => [
                        styles.langButton,
                        !wide && styles.languageChoice,
                        !wide && width >= 420 && { flex: 1 },
                        isHovered(state) && !active && { backgroundColor: colors.langHover },
                        active && styles.langButtonActive,
                      ]}
                    >
                      <Flag kind={item.flag} />
                      <View style={styles.langTextWrap}>
                        <Text style={styles.langName}>{item.name}</Text>
                        <Text style={styles.langNative}>{item.native}</Text>
                      </View>
                      {!wide && active && <Text style={styles.tick}>✓</Text>}
                    </Pressable>
                  );
                })}
              </View>
            </HeaderSection>

            <HeaderSection wide={wide} open={progressExpanded} reduced={reduced}>
              <View style={[styles.progressCard, wide ? { marginTop: 24, paddingTop: 16 } : styles.mobileProgress]}>
                <View style={styles.progressTop}>
                  <Text style={styles.progressTitle}>{wide ? 'Today' : names[language]}</Text>
                  <Text style={styles.metaText}>{deck.length} words</Text>
                </View>

                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ selected: mode === 'new' }}
                  onPress={() => switchMode('new')}
                  style={(state) => [
                    styles.modeRow,
                    isHovered(state) && mode !== 'new' && { backgroundColor: colors.langHover },
                    mode === 'new' && styles.modeRowActive,
                  ]}
                >
                  <View style={styles.modeRowTop}>
                    <Text style={[styles.statLabel, mode === 'new' && styles.modeTextActiveNew]}>New words</Text>
                    <Text style={[styles.statValue, mode === 'new' && styles.modeTextActiveNew]}>
                      {stats.newDone} / {NEW_PER_DAY}
                    </Text>
                  </View>
                  <View style={[styles.progressTrack, { marginTop: 6 }]}>
                    <View
                      style={[styles.progressFill, { width: `${Math.min(1, stats.newDone / NEW_PER_DAY) * 100}%` }]}
                      accessibilityRole="progressbar"
                      accessibilityValue={{ min: 0, max: NEW_PER_DAY, now: Math.min(stats.newDone, NEW_PER_DAY) }}
                    />
                  </View>
                </Pressable>

                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ selected: mode === 'review' }}
                  onPress={() => switchMode('review')}
                  style={(state) => [
                    styles.modeRow,
                    isHovered(state) && mode !== 'review' && { backgroundColor: colors.langHover },
                    mode === 'review' && styles.modeRowActiveReview,
                  ]}
                >
                  <View style={styles.modeRowTop}>
                    <Text style={[styles.statLabel, mode === 'review' && styles.modeTextActiveReview]}>Reviews</Text>
                    <Text style={[styles.statValue, mode === 'review' && styles.modeTextActiveReview]}>
                      {stats.reviewDone} done · {stats.due} due
                    </Text>
                  </View>
                </Pressable>

                <View style={styles.statDivider} />

                <View style={styles.statRow}>
                  <Text style={styles.statLabel}>Mastered</Text>
                  <Text style={styles.statValue}>{stats.mastered} / {deck.length}</Text>
                </View>
                <View style={styles.progressTrack}>
                  <View
                    style={[styles.progressFill, { width: `${(stats.mastered / deck.length) * 100}%` }]}
                    accessibilityRole="progressbar"
                    accessibilityValue={{ min: 0, max: deck.length, now: stats.mastered }}
                  />
                </View>
                <Text style={styles.progressNote}>Learning {stats.learning} · New {stats.unseen}</Text>

                <Text style={styles.daysLabel}>Last 7 days</Text>
                <View style={styles.daysRow} accessibilityLabel="Practice activity for the last 7 days">
                  {stats.last7.map(day => (
                    <View
                      key={day.key}
                      style={[
                        styles.dayDot,
                        day.active && styles.dayDotActive,
                        day.completed && styles.dayDotComplete,
                        day.key === stats.last7[6].key && styles.dayDotToday,
                      ]}
                    />
                  ))}
                </View>
              </View>
            </HeaderSection>
          </View>

          <View style={wide ? styles.main : [styles.layoutNarrow, { paddingTop: practiceTop }]}>
            <Animated.View style={{ opacity: cardOpacity, transform: [{ translateY: cardY }] }}>
            {showPrev && lastWord ? (
              <View style={[styles.card, { padding: wide ? 22 : 12 }]}>
                <View style={styles.cardHeader}>
                  <View style={styles.modeChip}>
                    <Text style={styles.modeChipText}>↺  Last word</Text>
                  </View>
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => setShowPrev(false)}
                    style={(state) => [
                      styles.prevButton,
                      isHovered(state) && styles.prevButtonHover,
                      state.pressed && { opacity: 0.7 },
                    ]}
                  >
                    <Text style={styles.prevButtonText}>Back to practice →</Text>
                  </Pressable>
                </View>

                <View style={styles.recapHead}>
                  <View style={styles.recapTitleWrap}>
                    <Text style={[styles.recapWord, { fontSize: wide ? 30 : 24 }]}>
                      {isJa ? (lastWord.wordHiragana ?? lastWord.word) : lastWord.word}
                      {isJa && lastWord.wordRomaji ? (
                        <Text style={styles.recapRomaji}>  {lastWord.wordRomaji}</Text>
                      ) : null}
                    </Text>
                    <Text style={styles.recapMeaning}>
                      {lastWord.meaning
                        ? lastWord.meaning[0].toUpperCase() + lastWord.meaning.slice(1)
                        : ''}
                    </Text>
                  </View>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Play pronunciation"
                    onPress={() => speak(
                      isJa && lastWord.wordHiragana ? lastWord.wordHiragana : lastWord.word,
                      language,
                    )}
                    style={({ pressed }) => [styles.speakerButton, pressed && { opacity: 0.6 }]}
                  >
                    <Image source={require('./assets/pixels/speaker.png')} style={styles.soundIcon} />
                  </Pressable>
                </View>

                <View style={[styles.media, wide ? styles.mediaRow : styles.mediaColumn, { marginTop: 12 }]}>
                  <View style={[styles.illustration, wide ? styles.illustrationSquare : { height: imageHeight }, { backgroundColor: frames[lastWord.image] }]}>
                    <Image
                      source={images[lastWord.image]}
                      style={styles.illustrationImg}
                      resizeMode="contain"
                      accessibilityLabel="Picture"
                    />
                  </View>
                  <View style={[styles.promptPanel, wide ? styles.promptPanelWide : { padding: 12 }]}>
                    <Text style={[styles.promptText, { fontSize: wide ? 20 : 17, lineHeight: wide ? 32 : 26 }]}>
                      {recapSentence}
                    </Text>
                    {recapRomaji ? (
                      <Text style={[styles.promptRomaji, { fontSize: largeText ? 15 : 13, lineHeight: largeText ? 24 : 20 }]}>
                        {recapRomaji}
                      </Text>
                    ) : null}
                    {lastWord.translation ? (
                      <>
                        <View style={[styles.promptDivider, !wide && { marginVertical: 7 }]} />
                        <Text
                          style={[
                            styles.translationText,
                            { fontSize: largeText ? 15 : 13.5, lineHeight: largeText ? 22 : 19 },
                          ]}
                        >
                          {lastWord.translation}
                        </Text>
                      </>
                    ) : null}
                  </View>
                </View>
              </View>
            ) : currentWord ? (
              <View>
                <View style={styles.cardHeader}>
                  <Text style={[styles.cardTitle, width < 360 && { fontSize: 28 }]}>Picture match</Text>
                  <View style={styles.cardHeaderRight}>
                    {lastWord && (
                      <Pressable
                        accessibilityRole="button"
                        disabled={!!answered}
                        onPress={() => setShowPrev(true)}
                        style={(state) => [
                          styles.prevButton,
                          isHovered(state) && styles.prevButtonHover,
                          state.pressed && { opacity: 0.7 },
                        ]}
                      >
                        <Text style={styles.prevButtonText}>↶ Last</Text>
                      </Pressable>
                    )}
                    <View style={styles.counter}>
                      <Image source={require('./assets/pixels/bolt.png')} style={{ width: 17, height: 21 }} />
                      <Text style={styles.countText}>
                        {mode === 'new' ? `${stats.newDone}/${NEW_PER_DAY}` : `${stats.due} due`}
                      </Text>
                    </View>
                  </View>
                </View>

                <View>
                  <View ref={pageRef} collapsable={false} style={{ marginHorizontal: -6, paddingHorizontal: 6, paddingBottom: 6, marginBottom: -6, backgroundColor: colors.page }}>
                    {renderQuestion(currentWord, options, answered)}
                  </View>
                  {flipping && (
                    <FlipGrid pageRef={pageRef} waveRef={waveRef} turn={turn} wide={width >= 600}>
                      {renderQuestion(headWord, freshOptions, null, true)}
                    </FlipGrid>
                  )}
                </View>
              </View>
            ) : (
              <View style={[styles.card, styles.complete, { padding: wide ? 22 : 12 }]}>
                <View style={styles.finishIcon}><Text style={styles.finishIconText}>✓</Text></View>
                <Text style={styles.completeTitle}>{complete.title}</Text>
                <Text style={styles.completeText}>
                  {stats.newDone} new words learned · {stats.reviewDone} reviews done
                </Text>
                <Text style={styles.completeNote}>{complete.note}</Text>
                {complete.action && (
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => switchMode(complete.action.mode)}
                    style={({ pressed }) => [
                      styles.completeButton,
                      pressed && { backgroundColor: colors.blueDark },
                    ]}
                  >
                    <Text style={styles.completeButtonText}>{complete.action.label}</Text>
                  </Pressable>
                )}
              </View>
            )}
            </Animated.View>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.page },
  loadingScreen: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 14, padding: 24 },
  storageMessage: { textAlign: 'center', color: colors.ink, fontFamily: fonts.body, fontSize: 14 },
  saveWarning: { padding: 12, backgroundColor: colors.incorrectBg },
  scroll: { flex: 1 },
  scrollContent: { flexGrow: 1 },
  masthead: {
    height: 60, backgroundColor: colors.blue,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: 3,
    borderBottomColor: colors.line,
  },
  brand: { flexDirection: 'row', alignItems: 'center' },
  logo: { width: 32, height: 28, marginRight: 6 },
  brandText: { fontFamily: fonts.heading, fontSize: 34, color: colors.card },
  period: { color: colors.lime },
  mastheadNote: { fontFamily: fonts.heading, color: colors.lime, fontSize: 25 },

  layout: { width: '100%', alignSelf: 'center' },
  layoutWide: { maxWidth: 1020, flexDirection: 'row', gap: 40, paddingHorizontal: 24, paddingBottom: 28 },
  layoutNarrow: { width: '100%', alignSelf: 'center', maxWidth: 700, paddingHorizontal: 16, paddingBottom: 24 },
  mobileTools: { flexDirection: 'row', gap: 12 },
  toolButton: { minHeight: 44, justifyContent: 'center' },
  toolText: { fontFamily: fonts.body, fontSize: 13, fontWeight: '700', color: colors.card },
  headerExtension: { backgroundColor: colors.blue, borderBottomWidth: 3, borderBottomColor: colors.line },
  headerSection: { flexShrink: 0, paddingHorizontal: 16, paddingBottom: 16 },
  mobileProgress: { backgroundColor: colors.card, borderWidth: 2, borderColor: colors.ink, padding: 14, paddingHorizontal: 16 },
  sidebar: { flexShrink: 0, width: 216, paddingTop: 8 },
  main: { flex: 1, minWidth: 0 },

  eyebrow: {
    fontFamily: fonts.body, marginBottom: 8, fontSize: 10.5, letterSpacing: 1.6,
    fontWeight: '800', textTransform: 'uppercase', color: colors.blue,
  },
  languages: { gap: 8 },
  languageRow: { flexDirection: 'row' },
  languageChoice: { borderColor: colors.ink, borderWidth: 2, backgroundColor: colors.card, minHeight: 60 },
  tick: { marginLeft: 'auto', fontWeight: '900', fontSize: 20, color: colors.ink },
  langButton: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    paddingVertical: 9, paddingHorizontal: 11,
    backgroundColor: 'transparent', borderWidth: 1, borderColor: 'transparent', borderRadius: 2,
  },
  langButtonActive: { backgroundColor: colors.langActiveBg, borderColor: colors.langActiveBorder },
  langTextWrap: { flexShrink: 1 },
  langName: { fontFamily: fonts.body, fontSize: 15, fontWeight: '700', color: colors.ink },
  langNative: { fontFamily: fonts.body, color: colors.muted, marginTop: 2, fontSize: 12 },
  flag: {
    flexShrink: 0, width: 35, height: 25, borderRadius: 5,
    borderWidth: 1, borderColor: 'rgba(39,38,38,0.13)', backgroundColor: '#fff',
  },
  flagCenter: { alignItems: 'center', justifyContent: 'center' },
  flagSun: { width: 13, height: 13, borderRadius: 7, backgroundColor: '#b33e48' },
  flagClip: { overflow: 'hidden' },
  flagStripe: { width: '100%' },

  progressCard: { borderTopWidth: 1, borderTopColor: colors.line, paddingHorizontal: 8 },
  progressTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  progressTitle: { fontFamily: fonts.body, fontSize: 13, fontWeight: '700', color: colors.ink },
  metaText: { fontFamily: fonts.body, color: colors.muted, fontSize: 11.5 },
  statRow: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    gap: 8, marginTop: 10, marginBottom: 4,
  },
  modeRow: {
    marginHorizontal: -8, marginTop: 6, paddingVertical: 8, paddingHorizontal: 8,
    borderRadius: 2, borderWidth: 1, borderColor: 'transparent',
  },
  modeRowActive: { backgroundColor: colors.langActiveBg, borderColor: colors.langActiveBorder },
  modeRowActiveReview: { backgroundColor: colors.lime, borderColor: colors.ink },
  modeTextActiveNew: { color: colors.blue, fontWeight: '700' },
  modeTextActiveReview: { color: colors.ink, fontWeight: '700' },
  modeRowTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  statLabel: { fontFamily: fonts.body, fontSize: 13, color: colors.ink },
  statValue: { fontFamily: fonts.body, fontSize: 12, color: colors.muted },
  statDivider: { height: 1, backgroundColor: colors.line, marginVertical: 12 },
  progressTrack: {
    width: '100%', height: 6, borderRadius: 2, backgroundColor: colors.progressTrack, overflow: 'hidden',
  },
  progressFill: { height: '100%', backgroundColor: colors.blue, borderRadius: 2 },
  progressNote: { fontFamily: fonts.body, color: colors.muted, fontSize: 11.5, marginTop: 8 },
  daysLabel: { fontFamily: fonts.body, color: colors.muted, fontSize: 11.5, marginTop: 12, marginBottom: 6 },
  daysRow: { flexDirection: 'row', gap: 5 },
  dayDot: {
    width: 14, height: 14, borderRadius: 4, backgroundColor: colors.progressTrack,
    borderWidth: 1, borderColor: 'transparent',
  },
  dayDotActive: { backgroundColor: colors.lime },
  dayDotComplete: { backgroundColor: colors.blue },
  dayDotToday: { borderColor: colors.blue },

  question: { borderWidth: 3, borderColor: colors.ink, boxShadow: '4px 4px 0 #121319', marginTop: 10, backgroundColor: colors.lime },
  stageWide: { flex: 1.2 },
  counter: { flexDirection: 'row', gap: 4, alignItems: 'center' },
  countText: { fontFamily: fonts.heading, fontSize: 25, color: colors.ink },
  verdict: { fontFamily: fonts.heading, fontSize: 23, color: colors.ink, paddingHorizontal: 10, backgroundColor: colors.lime },
  card: { backgroundColor: colors.card, borderWidth: 3, borderColor: colors.ink, boxShadow: '4px 4px 0 #121319' },
  cardHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  cardHeaderRight: { flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 1, flexWrap: 'wrap', justifyContent: 'flex-end' },
  prevButton: {
    paddingVertical: 5, paddingHorizontal: 10, borderRadius: 2,
    borderWidth: 1, borderColor: colors.line, backgroundColor: colors.card,
  },
  prevButtonHover: { backgroundColor: colors.optionHover, borderColor: colors.ink },
  prevButtonText: { fontFamily: fonts.body, fontSize: 11.5, fontWeight: '700', color: colors.blue },
  recapHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginTop: 14 },
  recapTitleWrap: { flex: 1, minWidth: 0 },
  recapWord: { fontFamily: fonts.body, fontWeight: '700', color: colors.ink, letterSpacing: -0.8 },
  recapRomaji: { fontFamily: fonts.body, fontSize: 15, fontWeight: '400', color: colors.muted, letterSpacing: 0 },
  recapMeaning: { fontFamily: fonts.body, fontSize: 15, color: colors.muted, marginTop: 4 },
  modeChip: { paddingVertical: 5, paddingHorizontal: 10, borderRadius: 2, backgroundColor: colors.chip },
  modeChipText: { fontFamily: fonts.body, fontSize: 11, fontWeight: '700', color: colors.blue },
  cardTitle: { fontFamily: fonts.heading, fontSize: 40, color: colors.ink },
  media: { width: '100%' },
  mediaRow: { flexDirection: 'row', alignItems: 'stretch' },
  mediaColumn: { gap: 10 },
  illustration: {
    width: '100%', backgroundColor: colors.illustration, borderRadius: 2,
    alignItems: 'center', justifyContent: 'center', overflow: 'hidden',
  },
  illustrationSquare: { width: 220, height: 220, flexShrink: 0 },
  illustrationImg: { width: '100%', height: '100%' },
  answerOverlay: {
    position: 'absolute', top: 0, left: '13%', right: '13%', bottom: 0,
    backgroundColor: 'rgba(10, 11, 37, 0.83)',
    alignItems: 'center', justifyContent: 'center', paddingHorizontal: 10, gap: 2,
  },
  overlayWord: {
    fontFamily: fonts.body, fontWeight: '700', color: '#fff', textAlign: 'center', letterSpacing: -0.4,
  },
  overlayRomaji: {
    fontFamily: fonts.body, fontSize: 14, color: 'rgba(255,255,255,0.82)', textAlign: 'center', marginBottom: 2,
  },
  overlayMeaning: {
    fontFamily: fonts.body, fontSize: 16, color: 'rgba(255,255,255,0.88)', textAlign: 'center',
  },
  promptPanel: {
    backgroundColor: colors.lime, padding: 16, borderTopColor: colors.ink, borderTopWidth: 3, justifyContent: 'center',
  },
  promptPanelWide: { flex: 1, borderTopWidth: 0, borderLeftWidth: 3, borderLeftColor: colors.ink, minHeight: 220, padding: 22 },
  promptText: { fontFamily: fonts.body, color: colors.ink, fontWeight: '800' },
  promptRomaji: { fontFamily: fonts.body, color: colors.muted, marginTop: 4 },
  promptDivider: { height: 1, backgroundColor: '#99af33', marginVertical: 12 },
  translationText: { fontFamily: fonts.body, color: colors.ink, fontWeight: '600' },
  blank: { color: colors.blue, fontWeight: '800' },

  options: { flexDirection: 'row', flexWrap: 'wrap', gap: 14, marginTop: 40 },
  optionWrap: { flexGrow: 1, flexBasis: '45%', minWidth: 0 },
  option: {
    alignItems: 'center', justifyContent: 'center',
    paddingVertical: 16, paddingHorizontal: 23, minHeight: 85, backgroundColor: colors.card,
    borderWidth: 2, borderColor: colors.ink, boxShadow: '3px 4px 0 #121319', flexGrow: 1,
  },
  letter: {
    position: 'absolute', top: 0, left: 0, backgroundColor: colors.ink,
    fontFamily: fonts.heading, color: colors.card, fontSize: 17, width: 19, lineHeight: 19, textAlign: 'center',
  },
  optionSpeaker: {
    position: 'absolute', top: 0, right: 0, zIndex: 1, width: 30, height: 30,
    alignItems: 'center', justifyContent: 'center',
  },
  soundIcon: { width: 17, height: 12 },
  optionHover: { backgroundColor: colors.optionHover, borderColor: colors.ink },
  optionCorrect: { backgroundColor: colors.correctBg, borderColor: colors.ink },
  optionIncorrect: { backgroundColor: colors.incorrectBg, borderColor: colors.ink },
  optionText: {
    fontFamily: fonts.body, fontSize: 20, fontWeight: '800', color: colors.ink, textAlign: 'center',
  },
  optionSubtext: {
    fontFamily: fonts.body, fontSize: 13, color: colors.muted, marginTop: 2, textAlign: 'center',
  },

  speakerButton: {
    width: 44, height: 44, borderRadius: 2, alignItems: 'center', justifyContent: 'center',
    backgroundColor: colors.chip,
  },

  complete: { alignItems: 'center', paddingVertical: 52 },
  finishIcon: {
    width: 48, height: 48, borderRadius: 24, backgroundColor: colors.chip,
    alignItems: 'center', justifyContent: 'center',
  },
  finishIconText: { fontFamily: fonts.body, color: colors.blue, fontSize: 23 },
  completeTitle: {
    fontFamily: fonts.heading, fontSize: 37,
    marginTop: 16, marginBottom: 10, color: colors.ink, textAlign: 'center',
  },
  completeText: { fontFamily: fonts.body, color: colors.muted, fontSize: 14, marginBottom: 6, textAlign: 'center' },
  completeNote: { fontFamily: fonts.body, color: colors.muted, fontSize: 12, textAlign: 'center' },
  completeButton: {
    marginTop: 16, paddingVertical: 11, paddingHorizontal: 16, borderRadius: 2,
    backgroundColor: colors.blue, borderWidth: 1, borderColor: colors.blue,
  },
  completeButtonText: { fontFamily: fonts.body, color: '#fff', fontWeight: '700', fontSize: 14 },
});
