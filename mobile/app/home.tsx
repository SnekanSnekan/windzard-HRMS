import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { refName } from '../src/api/types';
import { LatestNotices, MonthStats, NextHoliday } from '../src/components/home-parts';
import { PunchCard } from '../src/components/punch-card';
import { ScreenFrame } from '../src/components/screen-frame';
import { greeting } from '../src/lib/format';
import { useUser } from '../src/lib/session';

// The employee's home: punch card first, then this month at a glance, notices and the next holiday.

export default function HomeScreen() {
  const user = useUser();
  const qc = useQueryClient();
  const [refreshing, setRefreshing] = useState(false);
  const subtitle = [refName(user?.designation), refName(user?.department)].filter(Boolean).join(' · ');

  async function refresh() {
    setRefreshing(true);
    await qc.invalidateQueries();
    setRefreshing(false);
  }

  return (
    <ScreenFrame
      title={`${greeting()}, ${user?.firstName ?? ''}`.trim()}
      subtitle={subtitle || undefined}
      back={false}
      onRefresh={() => void refresh()}
      refreshing={refreshing}
    >
      <PunchCard />
      <MonthStats />
      <NextHoliday />
      <LatestNotices />
    </ScreenFrame>
  );
}
