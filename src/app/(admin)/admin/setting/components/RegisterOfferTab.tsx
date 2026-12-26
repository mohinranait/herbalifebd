'use client';

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { Switch } from '@/components/ui/switch';
import { CURRENCY } from '@/lib/envSecret';
import { offerDiscount } from '@/lib/register-offer';
import { IAppSettings } from '@/models/app-setting';

type Props = {
  offer: IAppSettings['registerOffer'];
  onChange: (path: string, value: number | boolean) => void;
};

const EXAMPLE = 1000;

/** The discount that makes visitors register before they order. */
export default function RegisterOfferTab({ offer, onChange }: Props) {
  const enabled = Boolean(offer?.enabled);
  const percent = offer?.percent ?? 10;
  const firstOrderOnly = offer?.firstOrderOnly !== false;

  return (
    <Card className='py-5'>
      <CardHeader>
        <CardTitle>Register Offer</CardTitle>
        <CardDescription>
          Customers who register or log in get a discount. Visitors see it above the order button.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="flex justify-between items-center gap-4">
          <div>
            <p className="font-medium">Offer</p>
            <p className="text-sm text-muted-foreground">
              {!enabled
                ? 'Off: nobody sees it, nothing is discounted'
                : percent > 0
                  ? 'On: orders of registered customers are discounted'
                  : 'Enter a percentage below: without one there is no discount'}
            </p>
          </div>
          <Switch aria-label="Offer" checked={enabled} onCheckedChange={(v) => onChange('registerOffer.enabled', v)} />
        </div>

        <Separator />

        <div className="space-y-2 max-w-xs">
          <Label htmlFor="register-offer-percent">Discount (%)</Label>
          <Input
            id="register-offer-percent"
            type="number"
            min={1}
            max={100}
            value={percent || ''}
            onChange={(e) => onChange('registerOffer.percent', Math.min(100, Math.max(0, Number(e.target.value) || 0)))}
          />
          <p className="text-xs text-muted-foreground">
            On products worth {CURRENCY} {EXAMPLE} the customer pays {CURRENCY}{' '}
            {offerDiscount({ percent, firstOrderOnly }, EXAMPLE)} less. The delivery charge is not discounted.
          </p>
        </div>

        <Separator />

        <div className="flex justify-between items-center gap-4">
          <div>
            <p className="font-medium">First order only</p>
            <p className="text-sm text-muted-foreground">
              On: once per account and per phone number. Off: every order of a registered customer.
            </p>
          </div>
          <Switch
            aria-label="First order only"
            checked={firstOrderOnly}
            onCheckedChange={(v) => onChange('registerOffer.firstOrderOnly', v)}
          />
        </div>
      </CardContent>
    </Card>
  );
}
