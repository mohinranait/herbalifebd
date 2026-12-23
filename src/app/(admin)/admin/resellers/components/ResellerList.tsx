"use client";

import { useState } from "react";
import { Edit, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useDeleteResellerMutation, useGetResellersQuery } from "@/redux/service/resellers";
import { IReseller } from "@/redux/service/resellers/type";

import ResellerModal from "./ResellerModal";

const ResellerList = () => {
  const { data, isLoading, isError } = useGetResellersQuery();
  const [deleteReseller, { isLoading: isDeleting }] = useDeleteResellerMutation();

  const [modalOpen, setModalOpen] = useState(false);
  const [selected, setSelected] = useState<IReseller | null>(null);
  const [toDelete, setToDelete] = useState<IReseller | null>(null);

  const resellers = data?.data || [];

  const openModal = (reseller: IReseller | null) => {
    setSelected(reseller);
    setModalOpen(true);
  };

  const handleDelete = async () => {
    if (!toDelete) return;
    try {
      await deleteReseller(toDelete.id).unwrap();
      toast.success("Reseller deleted");
      setToDelete(null);
    } catch (error: unknown) {
      const message = (error as { data?: { message?: string } })?.data?.message;
      toast.error(message || "Could not delete the reseller");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Resellers</h1>
          <p className="text-sm text-muted-foreground">
            The people you source products from. Customers never see this.
          </p>
        </div>
        <Button onClick={() => openModal(null)}>
          <Plus className="h-4 w-4" /> Add reseller
        </Button>
      </div>

      <Card className="py-5">
        <CardContent>
          {isError ? (
            <p className="py-8 text-center text-sm text-red-600">Could not load resellers. Please try again.</p>
          ) : isLoading ? (
            <div className="h-40 rounded-lg bg-muted animate-pulse" />
          ) : resellers.length === 0 ? (
            <div className="rounded-lg border border-dashed py-12 text-center">
              <p className="text-muted-foreground">No resellers yet.</p>
              <Button variant="outline" className="mt-3" onClick={() => openModal(null)}>
                Add the first one
              </Button>
            </div>
          ) : (
            <div className="overflow-x-auto rounded-lg border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Phone</TableHead>
                    <TableHead>Address</TableHead>
                    <TableHead className="text-right">Products</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {resellers.map((reseller) => (
                    <TableRow key={reseller.id}>
                      <TableCell>
                        <p className="font-medium">{reseller.name}</p>
                        {reseller.note && <p className="text-xs text-muted-foreground">{reseller.note}</p>}
                      </TableCell>
                      <TableCell>{reseller.phone || "—"}</TableCell>
                      <TableCell>{reseller.address || "—"}</TableCell>
                      <TableCell className="text-right">{reseller.totalProducts || 0}</TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-2">
                          <Button size="sm" variant="outline" aria-label="Edit reseller" onClick={() => openModal(reseller)}>
                            <Edit className="h-4 w-4" />
                          </Button>
                          <Button size="sm" variant="outline" aria-label="Delete reseller" onClick={() => setToDelete(reseller)}>
                            <Trash2 className="h-4 w-4 text-destructive" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      <ResellerModal open={modalOpen} onOpenChange={setModalOpen} reseller={selected} />

      <AlertDialog open={!!toDelete} onOpenChange={(open) => !open && setToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete reseller</AlertDialogTitle>
            <AlertDialogDescription>
              {`Delete "${toDelete?.name}"? This cannot be undone.`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction onClick={handleDelete} disabled={isDeleting} className="bg-destructive">
            Delete
          </AlertDialogAction>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default ResellerList;
