import { ResidentJourneyPerformancePanel } from './ResidentJourneyPerformancePanel';
import { ServiceResidentExperienceEditor as ResidentExperienceWorkspace } from './ServiceResidentExperienceEditorV2';

export function ServiceResidentExperienceEditor({ serviceAreaId, procedures }: {
  serviceAreaId: string;
  procedures: Array<Record<string, unknown>>;
}) {
  const primary = procedures.find((value) => value.is_primary === true) ?? procedures[0];
  const procedureKey = primary ? String(primary.procedure_key ?? '') : undefined;

  return (
    <>
      <ResidentExperienceWorkspace serviceAreaId={serviceAreaId} procedures={procedures} />
      <ResidentJourneyPerformancePanel serviceAreaId={serviceAreaId} procedureKey={procedureKey || undefined} />
    </>
  );
}
