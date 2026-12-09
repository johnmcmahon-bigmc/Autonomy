import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { BarChart3, Lightbulb } from "@/components/icons/ds";
import SEO from "@/components/SEO"
import { usePageHeader } from "@/components/ui/page-header"

export default function WinLoss() {
  usePageHeader("Win/Loss Analysis", "Insights into your wins and losses to improve outcomes.");

  return (
    <div className="flex-1 space-y-4 p-8 pt-6">
      <SEO title="Win/Loss Analysis" description="Insights into your wins and losses to improve outcomes." />
      
      <Card className="border-dashed border-2 border-muted-foreground/25">
        <CardHeader className="text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-ds-8 bg-muted">
            <BarChart3 className="h-6 w-6 text-muted-foreground" />
          </div>
          <CardTitle>Win/Loss Analysis Coming Soon</CardTitle>
          <CardDescription>
            This section will provide insights into your wins and losses to improve future outcomes.
          </CardDescription>
        </CardHeader>
        <CardContent className="text-center">
          <div className="flex items-center justify-center gap-2 text-sm text-muted-foreground">
            <Lightbulb className="h-4 w-4" />
            <span>Feature in development</span>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}