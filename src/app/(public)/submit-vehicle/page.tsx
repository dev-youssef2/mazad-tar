import { getServerI18n } from "@/i18n/server";
import { PlaceholderPage } from "@/components/ui/placeholder-page";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";

export default async function SubmitVehiclePage() {
  const { dict, locale } = await getServerI18n();

  return (
    <PlaceholderPage
      title={dict.pages.submitTitle}
      description={dict.pages.submitSub}
      mockLabel={dict.common.mockOnly}
      comingSoonLabel={dict.common.comingSoon}
    >
      <Card className="max-w-2xl">
        <CardContent className="space-y-4 p-6">
          <div className="space-y-2">
            <Label>{locale === "ar" ? "الماركة" : "Make"}</Label>
            <Input disabled placeholder="Toyota" />
          </div>
          <div className="space-y-2">
            <Label>{locale === "ar" ? "الموديل" : "Model"}</Label>
            <Input disabled placeholder="Camry" />
          </div>
          <div className="space-y-2">
            <Label>{locale === "ar" ? "السنة" : "Year"}</Label>
            <Input disabled placeholder="2022" />
          </div>
          <Button disabled className="w-full">
            {locale === "ar"
              ? "إرسال للمراجعة (لاحقًا)"
              : "Submit for review (later)"}
          </Button>
        </CardContent>
      </Card>
    </PlaceholderPage>
  );
}
