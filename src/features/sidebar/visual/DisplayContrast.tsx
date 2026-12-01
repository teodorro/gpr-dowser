import { FieldLabel } from '@/components/ui/field';
import { Slider } from '@/components/ui/slider';
import useVisualStore from '@/stores/visual-store';
import {
  DEFAULT_DISPLAY_PERCENTILE,
  MAX_DISPLAY_PERCENTILE,
  MIN_DISPLAY_PERCENTILE,
} from '@/visual/display-range';
import { useTranslation } from 'react-i18next';

/**
 * Picks the percentile of |amplitude| that maps to the ends of the palette.
 * 100% = the strongest sample; lower = more contrast, more saturation.
 */
export default function DisplayContrast() {
  const { t } = useTranslation();

  const displayPercentile = useVisualStore.use.displayPercentile();
  const setDisplayPercentile = useVisualStore.use.setDisplayPercentile();

  return (
    <div className="flex flex-col gap-2 mx-1 my-2 justify-between">
      <FieldLabel
        className="shrink-0 ml-2"
        htmlFor="display-percentile"
        title={t('DisplayRangeHint')}
      >
        {t('DisplayRange')}
      </FieldLabel>
      <div className="flex flex-row items-center gap-2 mx-1">
        <FieldLabel
          className="shrink-0 ml-2 w-12 tabular-nums cursor-pointer"
          htmlFor="display-percentile"
          title={t('ResetToDefault')}
          onDoubleClick={() => setDisplayPercentile(DEFAULT_DISPLAY_PERCENTILE)}
        >
          {displayPercentile.toFixed(1)}%
        </FieldLabel>
        <Slider
          id="display-percentile"
          value={[displayPercentile]}
          min={MIN_DISPLAY_PERCENTILE}
          max={MAX_DISPLAY_PERCENTILE}
          step={0.1}
          onValueChange={(value) => setDisplayPercentile(value[0])}
        />
      </div>
    </div>
  );
}
