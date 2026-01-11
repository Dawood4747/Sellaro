'use client';

import React, { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle, Button, Badge, Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger, Input, Label, Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@ecommerce/ui';
import { Plus, Edit, Trash2, Calendar, Tag, PlayCircle, Copy } from 'lucide-react';
import { format } from 'date-fns';
import { trpc } from '@/lib/trpc';
import { useToast } from '@/hooks/use-toast';
import { VisualRuleBuilder } from '@/components/promotions/visual-rule-builder';

interface Promotion {
  id: string;
  title: string;
  description?: string | null;
  type: 'automatic' | 'coupon';
  status: 'ACTIVE' | 'INACTIVE' | 'EXPIRED';
  priority: number;
  stackable: boolean;
  usageLimit?: number | null;
  usageCount: number;
  startsAt: Date;
  endsAt?: Date | null;
  rules?: any[];
  // Additional fields from API
  tenantId: string;
  createdAt: Date;
  updatedAt: Date;
  value?: any;
  conditions?: any[];
  actions?: any[];
}

export default function PromotionsPage() {
  const { toast } = useToast();
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [editingPromotion, setEditingPromotion] = useState<Promotion | null>(null);
  const [deletingPromotion, setDeletingPromotion] = useState<Promotion | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE' | 'INACTIVE' | 'EXPIRED'>('ALL');

  // Fetch promotions
  const { data: promotionsData, refetch: refetchPromotions, isLoading } = trpc.promotions.list.useQuery({
    status: statusFilter === 'ALL' ? undefined : statusFilter,
  });

  const createPromotionMutation = trpc.promotions.create.useMutation({
    onSuccess: () => {
      toast({
        title: 'Success',
        description: 'Promotion created successfully',
      });
      setIsCreateOpen(false);
      refetchPromotions();
    },
    onError: (error) => {
      toast({
        title: 'Error',
        description: error.message,
        variant: 'destructive',
      });
    },
  });

  const updatePromotionMutation = trpc.promotions.update.useMutation({
    onSuccess: () => {
      toast({
        title: 'Success',
        description: 'Promotion updated successfully',
      });
      setEditingPromotion(null);
      refetchPromotions();
    },
    onError: (error) => {
      toast({
        title: 'Error',
        description: error.message,
        variant: 'destructive',
      });
    },
  });

  const deletePromotionMutation = trpc.promotions.delete.useMutation({
    onSuccess: () => {
      toast({
        title: 'Success',
        description: 'Promotion deleted successfully',
      });
      setDeletingPromotion(null);
      refetchPromotions();
    },
    onError: (error) => {
      toast({
        title: 'Error',
        description: error.message,
        variant: 'destructive',
      });
    },
  });

  const handleCreatePromotion = (data: any) => {
    createPromotionMutation.mutate(data);
  };

  const handleUpdatePromotion = (data: any) => {
    if (editingPromotion) {
      updatePromotionMutation.mutate({
        id: editingPromotion.id,
        data,
      });
    }
  };

  const handleDeletePromotion = () => {
    if (deletingPromotion) {
      deletePromotionMutation.mutate({ id: deletingPromotion.id });
    }
  };

  const duplicatePromotion = (promotion: Promotion) => {
    const duplicatedData = {
      title: `${promotion.title} (Copy)`,
      description: promotion.description,
      type: promotion.type as 'automatic' | 'coupon',
      priority: promotion.priority,
      stackable: promotion.stackable,
      usageLimit: promotion.usageLimit,
      startsAt: new Date(),
      endsAt: promotion.endsAt,
      status: 'INACTIVE' as const,
      rules: promotion.rules || [],
    };
    createPromotionMutation.mutate(duplicatedData);
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'ACTIVE':
        return <Badge variant="default">Active</Badge>;
      case 'INACTIVE':
        return <Badge variant="secondary">Inactive</Badge>;
      case 'EXPIRED':
        return <Badge variant="destructive">Expired</Badge>;
      default:
        return <Badge variant="outline">Unknown</Badge>;
    }
  };

  const getTypeBadge = (type: string) => {
    switch (type) {
      case 'automatic':
        return <Badge variant="outline">Automatic</Badge>;
      case 'coupon':
        return <Badge variant="outline">Coupon</Badge>;
      default:
        return <Badge variant="outline">Unknown</Badge>;
    }
  };

  const filteredPromotions = promotionsData?.promotions.filter(promotion => 
    promotion.title.toLowerCase().includes(searchTerm.toLowerCase())
  ) || [];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Promotions</h1>
          <p className="text-muted-foreground">
            Create and manage promotional campaigns for your store
          </p>
        </div>
        
        <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
          <DialogTrigger asChild>
            <Button>
              <Plus className="h-4 w-4 mr-2" />
              Create Promotion
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-6xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Create New Promotion</DialogTitle>
              <DialogDescription>
                Set up a new promotional campaign with visual rule builder
              </DialogDescription>
            </DialogHeader>
            <VisualRuleBuilder
              onSave={handleCreatePromotion}
              onCancel={() => setIsCreateOpen(false)}
            />
          </DialogContent>
        </Dialog>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="pt-6">
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="flex-1">
              <Label htmlFor="search">Search Promotions</Label>
              <Input
                id="search"
                placeholder="Search by title..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
            
            <div className="sm:w-48">
              <Label htmlFor="status">Filter by Status</Label>
              <Select value={statusFilter} onValueChange={(value: any) => setStatusFilter(value)}>
                <SelectTrigger id="status">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">All Status</SelectItem>
                  <SelectItem value="ACTIVE">Active</SelectItem>
                  <SelectItem value="INACTIVE">Inactive</SelectItem>
                  <SelectItem value="EXPIRED">Expired</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Promotions List */}
      <Card>
        <CardHeader>
          <CardTitle>Active Promotions</CardTitle>
          <CardDescription>
            Manage your promotional campaigns and their performance
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="text-center py-8">Loading promotions...</div>
          ) : filteredPromotions.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              No promotions found. Create your first promotion to get started.
            </div>
          ) : (
            <div className="space-y-4">
              {filteredPromotions.map((promotion) => (
                <div key={promotion.id} className="border rounded-lg p-4">
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-2">
                        <h3 className="font-medium text-lg">{promotion.title}</h3>
                        {getTypeBadge(promotion.type)}
                        {getStatusBadge(promotion.status)}
                      </div>
                      {promotion.description && (
                        <p className="text-sm text-muted-foreground mb-3">{promotion.description}</p>
                      )}
                      <div className="flex flex-wrap gap-4 text-sm">
                        <div>
                          <span className="text-muted-foreground">Priority:</span>
                          <Badge variant="outline" className="ml-1">{promotion.priority}</Badge>
                        </div>
                        <div>
                          <span className="text-muted-foreground">Usage:</span>
                          <span className="ml-1">{promotion.usageCount} / {promotion.usageLimit || '∞'}</span>
                          {promotion.usageLimit && promotion.usageCount >= promotion.usageLimit && (
                            <span className="ml-1 text-destructive">(Limit Reached)</span>
                          )}
                        </div>
                        <div className="flex items-center">
                          <Calendar className="h-3 w-3 mr-1" />
                          <span>{format(new Date(promotion.startsAt), 'MMM d, yyyy')}</span>
                          {promotion.endsAt && (
                            <span className="ml-1 text-muted-foreground">
                              to {format(new Date(promotion.endsAt), 'MMM d, yyyy')}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center space-x-2 ml-4">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setEditingPromotion({
                          ...promotion,
                          type: promotion.type as 'automatic' | 'coupon',
                          status: promotion.status as 'ACTIVE' | 'INACTIVE' | 'EXPIRED'
                        })})
                      >
                        <Edit className="h-4 w-4" />
                      </Button>
                      
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => duplicatePromotion(promotion)}
                      >
                        <Copy className="h-4 w-4" />
                      </Button>
                      
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setDeletingPromotion(promotion)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Edit Promotion Dialog */}
      <Dialog open={!!editingPromotion} onOpenChange={(open) => !open && setEditingPromotion(null)}>
        <DialogContent className="max-w-6xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Edit Promotion</DialogTitle>
            <DialogDescription>
              Update your promotional campaign settings
            </DialogDescription>
          </DialogHeader>
          {editingPromotion && (
            <VisualRuleBuilder
              promotion={editingPromotion}
              onSave={handleUpdatePromotion}
              onCancel={() => setEditingPromotion(null)}
            />
          )}
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      {deletingPromotion && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 max-w-md w-full mx-4">
            <div className="mb-4">
              <h3 className="text-lg font-semibold mb-2">Delete Promotion</h3>
              <p className="text-sm text-muted-foreground">
                Are you sure you want to delete "{deletingPromotion.title}"? 
                This action cannot be undone and will remove the promotion permanently.
              </p>
            </div>
            <div className="flex justify-end space-x-2">
              <Button
                variant="outline"
                onClick={() => setDeletingPromotion(null)}
              >
                Cancel
              </Button>
              <Button
                variant="destructive"
                onClick={handleDeletePromotion}
              >
                Delete
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}