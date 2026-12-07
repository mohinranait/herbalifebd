'use client';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { IAppSettings } from '@/models/app-setting';

type TShippingZone = {
  areaName: string;
  fee: number;
};

type Props = {
  shipping: IAppSettings['shipping'] | undefined;
 onChange: (path: string, value: string | number | boolean | TShippingZone[]) => void
};

const ShippingTab = ({ shipping, onChange }: Props) => {

  // console.log({shipping});
  
  if (!shipping) return <p>Loading...</p>;

  return (
    <>
      <Card className='py-5'>
        <CardHeader>
          <CardTitle>Default Shipping Rates</CardTitle>
          <CardDescription>Configure fallback delivery fee and minimum order amount for free shipping (0 = disabled)</CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-6">
          <div className="space-y-2">
            <Label>Default Shipping Fee (৳)</Label>
            <Input
              type="number"
              min={0}
              value={shipping.defaultShippingFee ?? 0}
              onChange={(e) => onChange('shipping.defaultShippingFee', Math.max(0, Number(e.target.value) || 0))}
            />
          </div>
          <div className="space-y-2">
            <Label>Free Shipping Threshold (৳)</Label>
            <Input
              type="number"
              min={0}
              value={shipping.freeShippingThreshold ?? 0}
              onChange={(e) => onChange('shipping.freeShippingThreshold', Math.max(0, Number(e.target.value) || 0))}
            />
          </div>
        </CardContent>
      </Card>

      <Card className='py-5'>
        <CardHeader>
          <CardTitle>Shipping Zones</CardTitle>
          <CardDescription>Define different areas with custom shipping fees</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {shipping.shippingZones.map((zone, index) => (
            <Card key={index} className="border-dashed py-4">
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle className="text-base">Zone {index + 1}</CardTitle>
                <Button
                  variant="destructive"
                  size="sm"
                  onClick={() => {
                    const newZones = shipping.shippingZones.filter((_, i) => i !== index);
                    onChange('shipping.shippingZones', newZones);
                  }}
                >
                  Remove
                </Button>
              </CardHeader>
              <CardContent className="space-y-5">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>Zone Name</Label>
                    <Input
                      value={zone.areaName}
                      onChange={(e) => {
                        const newZones = [...shipping.shippingZones];
                        newZones[index] = { ...newZones[index], areaName: e.target.value };
                        onChange('shipping.shippingZones', newZones);
                      }}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Fee (৳)</Label>
                    <Input
                      type="number"
                      value={zone.fee}
                      onChange={(e) => {
                        const newZones = [...shipping.shippingZones];
                        newZones[index] = { ...newZones[index], fee: Number(e.target.value) };
                        onChange('shipping.shippingZones', newZones);
                      }}
                    />
                  </div>
                </div>

              
              </CardContent>
            </Card>
          ))}

          <Button
            variant="outline"
            type='button'
            onClick={() => {
              const newZones = [...shipping.shippingZones, { areaName: '', fee: 60 }];
              onChange('shipping.shippingZones', newZones);
            }}
          >
            + Add New Zone
          </Button>
        </CardContent>
      </Card>
    </>
  );
};

export default ShippingTab;