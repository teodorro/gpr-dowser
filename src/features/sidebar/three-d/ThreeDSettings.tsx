import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { ScrollArea } from '@/components/ui/scroll-area';
import { cn } from '@/lib/utils';
import { dataSliceStores } from '@/stores/data-slice-stores';
import useFileRegistryStore from '@/stores/file-registry-store';
import useThreeDStore from '@/stores/three-d-store';
import { GripVertical } from 'lucide-react';
import {
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type DragEvent,
  type KeyboardEvent,
} from 'react';
import { useTranslation } from 'react-i18next';

function moveToGap(ids: readonly string[], from: number, gap: number) {
  const to = gap > from ? gap - 1 : gap;
  if (to === from) return null;
  const next = [...ids];
  const [moved] = next.splice(from, 1);
  next.splice(to, 0, moved);
  return next;
}

export default function ThreeDSettings() {
  const { t } = useTranslation();
  const fileIds = useFileRegistryStore.use.fileIds();

  const [order, setOrder] = useState<readonly string[]>([]);

  const orderedIds = useMemo(() => {
    const open = new Set(fileIds);
    const kept = order.filter((id) => open.has(id));
    const keptSet = new Set(kept);
    return [...kept, ...fileIds.filter((id) => !keptSet.has(id))];
  }, [fileIds, order]);

  const scans = useMemo(
    () =>
      orderedIds.map((id) => ({
        id,
        label: dataSliceStores.get(id)?.getState().name ?? '',
      })),
    [orderedIds],
  );

  const selectedIds = useThreeDStore.use.selectedIds();
  const setSelectedIds = useThreeDStore.use.setSelectedIds();

  const selectedOpenIds = useMemo(() => {
    const open = new Set(fileIds);
    return new Set(selectedIds.filter((id) => open.has(id)));
  }, [fileIds, selectedIds]);

  const allSelected =
    scans.length > 0 && scans.every((scan) => selectedOpenIds.has(scan.id));
  const noneSelected = !scans.some((scan) => selectedOpenIds.has(scan.id));

  const commitSelection = (selected: ReadonlySet<string>) => {
    setSelectedIds(orderedIds.filter((id) => selected.has(id)));
  };

  const selectAll = () => {
    commitSelection(new Set(orderedIds));
  };

  const deselectAll = () => {
    setSelectedIds([]);
  };

  const toggleOne = (id: string, checked: boolean) => {
    const next = new Set(selectedOpenIds);
    if (checked) next.add(id);
    else next.delete(id);
    commitSelection(next);
  };

  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dropGap, setDropGap] = useState<number | null>(null);

  const handleRefs = useRef(new Map<string, HTMLButtonElement>());
  const refocusId = useRef<string | null>(null);

  useLayoutEffect(() => {
    if (refocusId.current === null) return;
    handleRefs.current.get(refocusId.current)?.focus();
    refocusId.current = null;
  }, [orderedIds]);

  const move = (from: number, gap: number) => {
    const next = moveToGap(orderedIds, from, gap);
    if (!next) return;
    setOrder(next);
    setSelectedIds(next.filter((id) => selectedOpenIds.has(id)));
  };

  const endDrag = () => {
    setDraggedId(null);
    setDropGap(null);
  };

  const onDragStart = (e: DragEvent<HTMLDivElement>, id: string) => {
    e.dataTransfer.effectAllowed = 'move';
    // Firefox does not start a drag without data.
    e.dataTransfer.setData('text/plain', id);
    setDraggedId(id);
  };

  const onDragOver = (e: DragEvent<HTMLDivElement>, index: number) => {
    if (draggedId === null) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    const rect = e.currentTarget.getBoundingClientRect();
    const gap = e.clientY > rect.top + rect.height / 2 ? index + 1 : index;
    if (gap !== dropGap) setDropGap(gap);
  };

  const onDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    if (draggedId !== null && dropGap !== null) {
      move(orderedIds.indexOf(draggedId), dropGap);
    }
    endDrag();
  };

  const onHandleKeyDown = (
    e: KeyboardEvent<HTMLButtonElement>,
    id: string,
    index: number,
  ) => {
    let gap: number;
    if (e.key === 'ArrowUp') gap = index - 1;
    else if (e.key === 'ArrowDown') gap = index + 2;
    else return;
    e.preventDefault();
    if (gap < 0 || gap > orderedIds.length) return;
    refocusId.current = id;
    move(index, gap);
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
        <div
          role="list"
          className="flex flex-col p-2"
          onDragLeave={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
              setDropGap(null);
            }
          }}
        >
          {scans.map((scan, index) => (
            <div
              key={scan.id}
              role="listitem"
              draggable
              onDragStart={(e) => onDragStart(e, scan.id)}
              onDragOver={(e) => onDragOver(e, index)}
              onDrop={onDrop}
              onDragEnd={endDrag}
              className={cn(
                'relative flex min-w-0 items-center gap-1 rounded-sm text-sm',
                draggedId === scan.id && 'opacity-50',
              )}
            >
              {dropGap === index && (
                <span className="bg-primary pointer-events-none absolute inset-x-0 -top-px h-0.5" />
              )}
              {dropGap === index + 1 && index === scans.length - 1 && (
                <span className="bg-primary pointer-events-none absolute inset-x-0 -bottom-px h-0.5" />
              )}
              <button
                type="button"
                ref={(el) => {
                  if (el) handleRefs.current.set(scan.id, el);
                  else handleRefs.current.delete(scan.id);
                }}
                aria-label={`${t('Reorder')} ${scan.label}`}
                title={t('ReorderHint')}
                onKeyDown={(e) => onHandleKeyDown(e, scan.id, index)}
                className="text-muted-foreground hover:text-foreground focus-visible:ring-ring cursor-grab rounded-sm focus-visible:ring-2 focus-visible:outline-none active:cursor-grabbing"
              >
                <GripVertical className="size-4" />
              </button>
              <label
                htmlFor={`three-d-scan-${scan.id}`}
                className="flex min-w-0 flex-1 cursor-pointer items-center gap-2 px-1 py-0.5"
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
            </div>
          ))}
        </div>
      </ScrollArea>
    </div>
  );
}
