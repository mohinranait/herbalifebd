"use client";

import React, { useState } from "react";
import {
  useGetCouponsQuery,
  useCreateCouponMutation,
  useUpdateCouponMutation,
  useDeleteCouponMutation,
  ICouponRecord,
} from "@/redux/service/coupons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Plus, Trash2, Tag, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { format } from "date-fns";

export default function AdminCouponsPage() {
  const { data, isLoading } = useGetCouponsQuery();
  const [createCoupon, { isLoading: creating }] = useCreateCouponMutation();
  const [updateCoupon] = useUpdateCouponMutation();
  const [deleteCoupon] = useDeleteCouponMutation();

  const [code, setCode] = useState("");
  const [discountType, setDiscountType] = useState<"percentage" | "fixed">("percentage");
  const [discountValue, setDiscountValue] = useState("");
  const [minOrderAmount, setMinOrderAmount] = useState("");
  const [maxDiscount, setMaxDiscount] = useState("");
  const [usageLimit, setUsageLimit] = useState("");
  const [expiresAt, setExpiresAt] = useState("");
  const [description, setDescription] = useState("");

  const coupons = data?.data || [];

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim() || !discountValue) {
      toast.error("Coupon code and discount value are required");
      return;
    }

    try {
      await createCoupon({
        code: code.trim().toUpperCase(),
        discountType,
        discountValue: Number(discountValue),
        minOrderAmount: minOrderAmount ? Number(minOrderAmount) : null,
        maxDiscount: maxDiscount ? Number(maxDiscount) : null,
        usageLimit: usageLimit ? parseInt(usageLimit, 10) : null,
        expiresAt: expiresAt || null,
        description: description.trim() || null,
        isActive: true,
      }).unwrap();

      toast.success("Coupon created successfully!");
      setCode("");
      setDiscountValue("");
      setMinOrderAmount("");
      setMaxDiscount("");
      setUsageLimit("");
      setExpiresAt("");
      setDescription("");
    } catch (err: unknown) {
      const msg = (err as { data?: { message?: string } })?.data?.message || "Failed to create coupon";
      toast.error(msg);
    }
  };

  const handleToggleActive = async (coupon: ICouponRecord) => {
    try {
      await updateCoupon({
        id: coupon.id,
        payload: { isActive: !coupon.isActive },
      }).unwrap();
      toast.success(`Coupon ${!coupon.isActive ? "activated" : "paused"}`);
    } catch {
      toast.error("Failed to update coupon status");
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Delete this coupon?")) return;
    try {
      await deleteCoupon(id).unwrap();
      toast.success("Coupon deleted");
    } catch {
      toast.error("Failed to delete coupon");
    }
  };

  return (
    <div className="p-4 sm:p-6 space-y-6 max-w-6xl mx-auto w-full">
      <div className="flex items-center gap-2.5">
        <div className="w-9 h-9 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
          <Tag className="w-5 h-5" />
        </div>
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight">Coupon Management</h1>
          <p className="text-xs sm:text-sm text-muted-foreground">
            Create discount codes, set minimum spend, usage limits, and expiry dates
          </p>
        </div>
      </div>

      {/* Create Coupon Form */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Create New Coupon</CardTitle>
          <CardDescription>Customers can apply active coupons on the checkout page</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleCreate} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Coupon Code *</Label>
              <Input
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                placeholder="e.g. SAVE10"
                className="uppercase"
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Discount Type</Label>
              <Select
                value={discountType}
                onValueChange={(v) => setDiscountType(v as "percentage" | "fixed")}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="percentage">Percentage (%)</SelectItem>
                  <SelectItem value="fixed">Fixed Amount (৳)</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">
                Discount Value ({discountType === "percentage" ? "%" : "৳"}) *
              </Label>
              <Input
                type="number"
                min={1}
                step="0.01"
                value={discountValue}
                onChange={(e) => setDiscountValue(e.target.value)}
                placeholder={discountType === "percentage" ? "10" : "200"}
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Min Order Subtotal (৳)</Label>
              <Input
                type="number"
                min={0}
                value={minOrderAmount}
                onChange={(e) => setMinOrderAmount(e.target.value)}
                placeholder="Optional (e.g. 1000)"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Max Discount Cap (৳)</Label>
              <Input
                type="number"
                min={0}
                value={maxDiscount}
                onChange={(e) => setMaxDiscount(e.target.value)}
                placeholder="Optional (for %)"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Usage Limit</Label>
              <Input
                type="number"
                min={1}
                value={usageLimit}
                onChange={(e) => setUsageLimit(e.target.value)}
                placeholder="Unlimited if empty"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Expires At</Label>
              <Input
                type="date"
                value={expiresAt}
                onChange={(e) => setExpiresAt(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Note / Description</Label>
              <Input
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Internal or promo label"
              />
            </div>

            <div className="sm:col-span-2 lg:col-span-4 flex justify-end pt-1">
              <Button type="submit" disabled={creating} className="gap-1.5 cursor-pointer">
                {creating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
                <span>Create Coupon</span>
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Coupons List Table */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">All Coupons ({coupons.length})</CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="py-10 flex items-center justify-center text-muted-foreground text-sm gap-2">
              <Loader2 className="w-4 h-4 animate-spin" /> Loading coupons...
            </div>
          ) : coupons.length === 0 ? (
            <div className="py-10 text-center text-sm text-muted-foreground">
              No coupons created yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Code</TableHead>
                    <TableHead>Discount</TableHead>
                    <TableHead>Min Order</TableHead>
                    <TableHead>Usage</TableHead>
                    <TableHead>Expiry</TableHead>
                    <TableHead>Active</TableHead>
                    <TableHead className="text-right">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {coupons.map((coupon) => (
                    <TableRow key={coupon.id}>
                      <TableCell className="font-bold">
                        <Badge variant="outline" className="font-mono">
                          {coupon.code}
                        </Badge>
                        {coupon.description && (
                          <p className="text-[11px] text-muted-foreground mt-1">{coupon.description}</p>
                        )}
                      </TableCell>
                      <TableCell>
                        {coupon.discountType === "percentage"
                          ? `${coupon.discountValue}%${coupon.maxDiscount ? ` (max ৳${coupon.maxDiscount})` : ""}`
                          : `৳${coupon.discountValue}`}
                      </TableCell>
                      <TableCell>
                        {coupon.minOrderAmount ? `৳${coupon.minOrderAmount}` : "—"}
                      </TableCell>
                      <TableCell>
                        {coupon.usedCount || 0} / {coupon.usageLimit || "∞"}
                      </TableCell>
                      <TableCell>
                        {coupon.expiresAt ? format(new Date(coupon.expiresAt), "dd MMM yyyy") : "No expiry"}
                      </TableCell>
                      <TableCell>
                        <Switch
                          checked={coupon.isActive !== false}
                          onCheckedChange={() => handleToggleActive(coupon)}
                        />
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleDelete(coupon.id)}
                          className="text-rose-500 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
