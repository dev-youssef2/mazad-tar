import { Construction } from "lucide-react";
import { Container } from "@/components/ui/container";
import { PageHeader } from "@/components/ui/page-header";
import { EmptyState } from "@/components/ui/empty-state";
import { Badge } from "@/components/ui/badge";

export function PlaceholderPage({
  title,
  description,
  mockLabel,
  comingSoonLabel,
  children,
}: {
  title: string;
  description?: string;
  mockLabel: string;
  comingSoonLabel: string;
  children?: React.ReactNode;
}) {
  return (
    <Container className="py-10">
      <PageHeader title={title} description={description} />
      <Badge variant="muted" className="mb-6">
        {mockLabel}
      </Badge>
      {children ?? (
        <EmptyState
          icon={<Construction className="h-10 w-10" />}
          title={comingSoonLabel}
          description={description}
        />
      )}
    </Container>
  );
}
