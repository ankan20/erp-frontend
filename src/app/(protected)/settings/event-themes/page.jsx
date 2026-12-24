"use client";

import HeaderWrapper from "@/components/layout/HeaderWrapper";
import PageHeader from "@/components/layout/PageHeader";
import EventThemesView from "@/components/season/EventThemesView";

/** Settings > Event Themes: try every birthday and event day. Nothing here is saved or seen by anybody else. */
export default function Page() {
  return (
    <HeaderWrapper header={<PageHeader />}>
      <EventThemesView />
    </HeaderWrapper>
  );
}
