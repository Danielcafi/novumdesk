import { ReactNode } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

interface StatsCardProps {
  title: string;
  value: string;
  change?: string;
  changeType?: "positive" | "negative" | "neutral";
  icon?: ReactNode;
  isLoading?: boolean;
}

export default function StatsCard({
  title,
  value,
  change,
  changeType = "neutral",
  icon,
  isLoading = false
}: StatsCardProps) {
  if (isLoading) {
    return (
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">
            <Skeleton className="h-4 w-24" />
          </CardTitle>
          <Skeleton className="h-4 w-4" />
        </CardHeader>
        <CardContent>
          <div className="flex items-end space-x-2">
            <Skeleton className="h-8 w-16" />
            <Skeleton className="h-5 w-12" />
          </div>
        </CardContent>
      </Card>
    );
  }

  const getChangeVariant = () => {
    switch (changeType) {
      case "positive":
        return "default";
      case "negative":
        return "destructive";
      default:
        return "secondary";
    }
  };

  const getChangeColor = () => {
    switch (changeType) {
      case "positive":
        return "text-chart-2 bg-chart-2/10";
      case "negative":
        return "text-destructive bg-destructive/10";
      default:
        return "text-chart-2 bg-chart-2/10";
    }
  };

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm font-medium text-muted-foreground">
          {title}
        </CardTitle>
        {icon && (
          <div className="text-chart-1">
            {icon}
          </div>
        )}
      </CardHeader>
      <CardContent>
        <div className="flex items-end space-x-2">
          <span className="text-2xl font-bold text-card-foreground">
            {value}
          </span>
          {change && (
            <Badge
              variant="secondary"
              className={cn("text-xs px-2 py-1 rounded", getChangeColor())}
            >
              {change}
            </Badge>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
