import { useEffect, useState } from 'react';
import countriesData from './data/countries.json';
import {
  DEFAULT_SAVE,
  loadSave,
  persistSave,
  recordRoundResult,
} from './utils/storage.js';
import { syncAchievements } from './utils/achievements.js';
import { haptics, setHapticsEnabled } from './utils/haptics.js';
import { HomeScreen } from './components/HomeScreen.jsx';
import { QuizFlagsShapes } from './components/QuizFlagsShapes.jsx';
import { QuizCapitalsMatch } from './components/QuizCapitalsMatch.jsx';
import { QuizHigherLower } from './components/QuizHigherLower.jsx';
import { QuizBorderHop } from './components/QuizBorderHop.jsx';
import { QuizBorderBlitz } from './components/QuizBorderBlitz.jsx';
import { QuizGeoImpostor } from './components/QuizGeoImpostor.jsx';
import { RoundSummary } from './components/RoundSummary.jsx';
import { RecordsModal } from './components/RecordsModal.jsx';
import { SettingsModal } from './components/SettingsModal.jsx';

export default function App() {
  const [save, setSave] = useState(() => {
    const loaded = loadSave();
    const { nextSave } = syncAchievements(loaded);
    if (nextSave !== loaded) persistSave(nextSave);
    return nextSave;
  });
  const [continent, setContinent] = useState('All');
  const [hardcore, setHardcore] = useState(false);
  const [screen, setScreen] = useState('home'); // 'home' | 'quiz' | 'summary'
  const [activeMode, setActiveMode] = useState(null);
  const [roundNonce, setRoundNonce] = useState(0);
  const [lastResult, setLastResult] = useState(null);
  const [recordsOpen, setRecordsOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  // Sync dark/light theme class + Android browser theme-color meta tag
  useEffect(() => {
    const isDark = save.settings.theme === 'dark';
    document.documentElement.classList.toggle('dark', isDark);
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', isDark ? '#0B0F1A' : '#F3F5FA');
    }
  }, [save.settings.theme]);

  // Sync haptics toggle
  useEffect(() => {
    setHapticsEnabled(save.settings.haptics);
  }, [save.settings.haptics]);

  const updateSave = (next) => {
    setSave(next);
    persistSave(next);
  };

  const handleToggleTheme = () => {
    const nextTheme = save.settings.theme === 'dark' ? 'light' : 'dark';
    updateSave({
      ...save,
      settings: { ...save.settings, theme: nextTheme },
    });
  };

  const handleToggleHaptics = () => {
    const nextVal = !save.settings.haptics;
    setHapticsEnabled(nextVal);
    if (nextVal) haptics.tap();
    updateSave({
      ...save,
      settings: { ...save.settings, haptics: nextVal },
    });
  };

  const flagsLength = save.settings.flagsLength ?? 10;

  const handleSelectFlagsLength = (nextLen) => {
    updateSave({
      ...save,
      settings: { ...save.settings, flagsLength: nextLen },
    });
    if (screen === 'quiz' && activeMode === 'flags') {
      setRoundNonce((n) => n + 1);
    }
  };

  const handleStartMode = (mode) => {
    setActiveMode(mode);
    setRoundNonce((n) => n + 1);
    setScreen('quiz');
  };

  const handleRoundComplete = (payload) => {
    const { nextSave: recordedSave, newRecords } = recordRoundResult(save, payload);
    const { nextSave, newlyUnlocked } = syncAchievements(recordedSave);
    updateSave(nextSave);

    const updatedRecord = nextSave.records[payload.mode][payload.continent];
    setLastResult({
      ...payload,
      newRecords,
      updatedRecord,
      newlyUnlockedAchievements: newlyUnlocked,
    });
    setScreen('summary');
  };

  const handlePlayAgain = () => {
    setRoundNonce((n) => n + 1);
    setScreen('quiz');
  };

  const handleGoHome = () => {
    setScreen('home');
  };

  const handleResetSave = () => {
    const fresh = {
      ...structuredClone(DEFAULT_SAVE),
      settings: { ...save.settings },
    };
    updateSave(fresh);
  };

  return (
    <div className="h-[100dvh] w-full bg-[#F3F5FA] dark:bg-[#0B0F1A] text-slate-900 dark:text-slate-100 flex justify-center overflow-hidden">
      {/* Android Portrait Viewport Shell (Full-bleed on phones, sleek centered portrait on desktop) */}
      <div className="w-full max-w-[440px] h-full flex flex-col relative overflow-hidden">
        {screen === 'home' && (
          <HomeScreen
            countries={countriesData}
            save={save}
            continent={continent}
            flagsLength={flagsLength}
            hardcore={hardcore}
            onSelectContinent={setContinent}
            onSelectFlagsLength={handleSelectFlagsLength}
            onToggleHardcore={setHardcore}
            onStartMode={handleStartMode}
            onToggleTheme={handleToggleTheme}
            onOpenRecords={() => setRecordsOpen(true)}
            onOpenSettings={() => setSettingsOpen(true)}
          />
        )}

        {screen === 'quiz' &&
          (activeMode === 'flags' || activeMode === 'shapes' || activeMode === 'weakSpots') && (
            <QuizFlagsShapes
              key={`${activeMode}-${continent}-${hardcore ? 'hc' : 'std'}-${activeMode === 'flags' ? flagsLength : '10'}-${roundNonce}`}
              mode={activeMode}
              countries={countriesData}
              continent={continent}
              mastery={save.mastery}
              hardcore={hardcore}
              flagsLength={flagsLength}
              onChangeFlagsLength={handleSelectFlagsLength}
              onExit={handleGoHome}
              onComplete={handleRoundComplete}
            />
          )}

        {screen === 'quiz' && activeMode === 'capitals' && (
          <QuizCapitalsMatch
            key={`capitals-${continent}-${hardcore ? 'hc' : 'std'}-${roundNonce}`}
            countries={countriesData}
            continent={continent}
            hardcore={hardcore}
            onExit={handleGoHome}
            onComplete={handleRoundComplete}
          />
        )}

        {screen === 'quiz' && activeMode === 'higherLower' && (
          <QuizHigherLower
            key={`higher-${continent}-${hardcore ? 'hc' : 'std'}-${roundNonce}`}
            countries={countriesData}
            continent={continent}
            hardcore={hardcore}
            onExit={handleGoHome}
            onComplete={handleRoundComplete}
          />
        )}

        {screen === 'quiz' && activeMode === 'borderHop' && (
          <QuizBorderHop
            key={`borderHop-${continent}-${hardcore ? 'hc' : 'std'}-${roundNonce}`}
            countries={countriesData}
            continent={continent}
            hardcore={hardcore}
            onExit={handleGoHome}
            onComplete={handleRoundComplete}
          />
        )}

        {screen === 'quiz' && activeMode === 'borderBlitz' && (
          <QuizBorderBlitz
            key={`borderBlitz-${continent}-${hardcore ? 'hc' : 'std'}-${roundNonce}`}
            countries={countriesData}
            continent={continent}
            hardcore={hardcore}
            onExit={handleGoHome}
            onComplete={handleRoundComplete}
          />
        )}

        {screen === 'quiz' && activeMode === 'geoImpostor' && (
          <QuizGeoImpostor
            key={`geoImpostor-${continent}-${hardcore ? 'hc' : 'std'}-${roundNonce}`}
            countries={countriesData}
            continent={continent}
            hardcore={hardcore}
            onExit={handleGoHome}
            onComplete={handleRoundComplete}
          />
        )}

        {screen === 'summary' && lastResult && (
          <RoundSummary
            result={lastResult}
            onPlayAgain={handlePlayAgain}
            onGoHome={handleGoHome}
          />
        )}

        {recordsOpen && (
          <RecordsModal
            countries={countriesData}
            save={save}
            initialContinent={continent}
            initialHardcore={hardcore}
            onClose={() => setRecordsOpen(false)}
          />
        )}

        {settingsOpen && (
          <SettingsModal
            save={save}
            onClose={() => setSettingsOpen(false)}
            onToggleTheme={handleToggleTheme}
            onToggleHaptics={handleToggleHaptics}
            onImportSave={(imported) => {
              const { nextSave } = syncAchievements(imported);
              updateSave(nextSave);
            }}
            onResetSave={handleResetSave}
          />
        )}
      </div>
    </div>
  );
}
