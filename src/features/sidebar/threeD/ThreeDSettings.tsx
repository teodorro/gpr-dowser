import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { ScrollArea } from '@/components/ui/scroll-area';
import { dataSliceStores } from '@/stores/data-slice-stores';
import useFileRegistryStore from '@/stores/file-registry-store';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';

export default function ThreeDSettings() {
  const { t } = useTranslation();
  const fileIds = useFileRegistryStore.use.fileIds();

  const scans = useMemo(
    () =>
      fileIds.map((id) => ({
        id,
        label: dataSliceStores.get(id)?.getState().name ?? '',
      })),
    [fileIds],
  );

  const [selectedIds, setSelectedIds] = useState<ReadonlySet<string>>(
    () => new Set(),
  );

  const selectedOpenIds = useMemo(() => {
    const open = new Set(fileIds);
    const next = new Set<string>();
    for (const id of selectedIds) {
      if (open.has(id)) next.add(id);
    }
    return next;
  }, [fileIds, selectedIds]);

  const allSelected =
    scans.length > 0 && scans.every((scan) => selectedOpenIds.has(scan.id));
  const noneSelected = !scans.some((scan) => selectedOpenIds.has(scan.id));

  const selectAll = () => {
    setSelectedIds(new Set(scans.map((scan) => scan.id)));
  };

  const deselectAll = () => {
    setSelectedIds(new Set());
  };

  const toggleOne = (id: string, checked: boolean) => {
    setSelectedIds(() => {
      const next = new Set(selectedOpenIds);
      if (checked) next.add(id);
      else next.delete(id);
      return next;
    });
  };

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-row gap-2">
        <Button
          variant="outline"
          size="sm"
          disabled={scans.length === 0 || allSelected}
          onClick={selectAll}
        >
          {t('SelectAll')}
        </Button>
        <Button
          variant="outline"
          size="sm"
          disabled={noneSelected}
          onClick={deselectAll}
        >
          {t('DeselectAll')}
        </Button>
      </div>

      <ScrollArea className="max-h-48 w-full rounded-md border">
        <div className="flex flex-col p-2">
          {scans.map((scan) => (
            <label
              key={scan.id}
              htmlFor={`three-d-scan-${scan.id}`}
              className="flex min-w-0 cursor-pointer items-center gap-2 rounded-sm px-1 py-0.5 text-sm"
            >
              <Checkbox
                id={`three-d-scan-${scan.id}`}
                checked={selectedOpenIds.has(scan.id)}
                onCheckedChange={(checked) =>
                  toggleOne(scan.id, checked === true)
                }
              />
              <span className="truncate" title={scan.label}>
                {scan.label}
              </span>
            </label>
          ))}
        </div>
      </ScrollArea>
    </div>
  );
}
