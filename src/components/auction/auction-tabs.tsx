"use client";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export function AuctionTabs({
  labels,
  panels,
}: {
  labels: { live: string; upcoming: string; ended: string };
  panels: {
    live: React.ReactNode;
    upcoming: React.ReactNode;
    ended: React.ReactNode;
  };
}) {
  return (
    <Tabs defaultValue="live">
      <TabsList className="mb-6">
        <TabsTrigger value="live">{labels.live}</TabsTrigger>
        <TabsTrigger value="upcoming">{labels.upcoming}</TabsTrigger>
        <TabsTrigger value="ended">{labels.ended}</TabsTrigger>
      </TabsList>
      <TabsContent value="live">{panels.live}</TabsContent>
      <TabsContent value="upcoming">{panels.upcoming}</TabsContent>
      <TabsContent value="ended">{panels.ended}</TabsContent>
    </Tabs>
  );
}
