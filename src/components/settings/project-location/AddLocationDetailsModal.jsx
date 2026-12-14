"use client";

import { Input } from "@/components/ui/input";
import SaveButton from "@/components/common/SaveButton";
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";

export default function AddLocationDetailsModal({
                                                    open,
                                                    onOpenChange,
                                                    newLocation,
                                                    setNewLocation,
                                                    onSave,
                                                    loading,
                                                    isEdit,
                                                }) {
    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="erp-dialog erp-dialog-md">
                <DialogHeader>
                    <DialogTitle>
                        {isEdit ? "Edit Location Details" : "Add Location Details"}
                    </DialogTitle>
                </DialogHeader>

                <div className="erp-dialog-form space-y-1.5">
                    <div className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-2">
                        <div className="erp-label px-1 py-1 text-[13px] text-[#1c3a5e] flex items-center gap-0.5 after:content-[':'] after:ml-auto after:pl-1 after:shrink-0">Store Location</div>
                        <Input
                            placeholder="Store Location"
                            value={newLocation.storeLocation}
                            onChange={(e) =>
                                setNewLocation((prev) => ({
                                    ...prev,
                                    storeLocation: e.target.value,
                                }))
                            }
                            className="h-[30px] flex-1 min-w-0 text-[13px]"
                        />
                    </div>
                    <div className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-2">
                        <div className="erp-label px-1 py-1 text-[13px] text-[#1c3a5e] flex items-center gap-0.5 after:content-[':'] after:ml-auto after:pl-1 after:shrink-0">Use Location</div>
                        <Input
                            placeholder="User Location"
                            value={newLocation.useLocation}
                            onChange={(e) =>
                                setNewLocation((prev) => ({
                                    ...prev,
                                    useLocation: e.target.value,
                                }))
                            }
                            className="h-[30px] flex-1 min-w-0 text-[13px]"
                        />
                    </div>

                    <div className="flex erp-dialog-actions">
                        <SaveButton onClick={onSave} loading={loading} disabled={loading} />
                    </div>
                </div>
            </DialogContent>
        </Dialog>
    );
}