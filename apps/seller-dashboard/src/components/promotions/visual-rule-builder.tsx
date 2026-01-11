'use client';

import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle, Button, Input, Label, Select, SelectContent, SelectItem, SelectTrigger, SelectValue, Textarea, Badge } from '@ecommerce/ui';
import { cn } from '@ecommerce/ui';
import { CalendarIcon, Plus, Trash2, Copy, Play } from 'lucide-react';
import { format } from 'date-fns';
import { trpc } from '@/lib/trpc';
import { useToast } from '@/hooks/use-toast';

interface RuleBuilderProps {
  promotion?: any;
  onSave: (data: any) => void;
  onCancel: () => void;
}

interface Condition {
  id: string;
  type: string;
  operator: string;
  value: string | number | string[];
  field?: string;
}

interface Action {
  id: string;
  type: string;
  value: number;
  target?: string;
  conditions?: any;
}

interface Rule {
  id: string;
  conditions: Condition[];
  actions: Action[];
  logic: 'AND' | 'OR';
}

export function VisualRuleBuilder({ promotion, onSave, onCancel }: RuleBuilderProps) {
  const { toast } = useToast();
  const [title, setTitle] = useState(promotion?.title || '');
  const [description, setDescription] = useState(promotion?.description || '');
  const [type, setType] = useState<'automatic' | 'coupon'>(promotion?.type || 'automatic');
  const [priority, setPriority] = useState(promotion?.priority || 0);
  const [stackable, setStackable] = useState(promotion?.stackable || false);
  const [usageLimit, setUsageLimit] = useState(promotion?.usageLimit || '');
  const [startsAt, setStartsAt] = useState<Date>(promotion?.startsAt || new Date());
  const [endsAt, setEndsAt] = useState<Date | undefined>(promotion?.endsAt || undefined);
  const [status, setStatus] = useState<'ACTIVE' | 'INACTIVE'>(promotion?.status || 'ACTIVE');
  
  const [rules, setRules] = useState<Rule[]>([]);
  const [ruleBuilderConfig, setRuleBuilderConfig] = useState<any>(null);
  const [testResult, setTestResult] = useState<any>(null);

  // Fetch rule builder configuration
  const { data: configData, isLoading: configLoading } = trpc.promotions.getRuleBuilderConfig.useQuery();
  
  // Initialize rules from promotion data
  useEffect(() => {
    if (promotion?.rules) {
      const initialRules = promotion.rules.map((rule: any, index: number) => ({
        id: `rule-${index}`,
        conditions: rule.conditions.map((cond: any, condIndex: number) => ({
          id: `cond-${index}-${condIndex}`,
          ...cond,
        })),
        actions: rule.actions.map((action: any, actionIndex: number) => ({
          id: `action-${index}-${actionIndex}`,
          ...action,
        })),
        logic: rule.logic || 'AND',
      }));
      setRules(initialRules);
    } else {
      // Add default empty rule
      setRules([{
        id: 'rule-0',
        conditions: [],
        actions: [],
        logic: 'AND',
      }]);
    }
  }, [promotion]);

  // Set rule builder config when data loads
  useEffect(() => {
    if (configData) {
      setRuleBuilderConfig(configData);
    }
  }, [configData]);

  const addRule = () => {
    setRules([...rules, {
      id: `rule-${rules.length}`,
      conditions: [],
      actions: [],
      logic: 'AND',
    }]);
  };

  const removeRule = (ruleId: string) => {
    if (rules.length > 1) {
      setRules(rules.filter(rule => rule.id !== ruleId));
    }
  };

  const duplicateRule = (ruleId: string) => {
    const rule = rules.find(r => r.id === ruleId);
    if (rule) {
      setRules([...rules, {
        ...rule,
        id: `rule-${rules.length}`,
        conditions: rule.conditions.map(cond => ({
          ...cond,
          id: `cond-${rules.length}-${Math.random()}`,
        })),
        actions: rule.actions.map(action => ({
          ...action,
          id: `action-${rules.length}-${Math.random()}`,
        })),
      }]);
    }
  };

  const addCondition = (ruleId: string) => {
    setRules(rules.map(rule => 
      rule.id === ruleId 
        ? {
            ...rule,
            conditions: [...rule.conditions, {
              id: `cond-${ruleId}-${rule.conditions.length}`,
              type: 'cart_total',
              operator: 'greater_than',
              value: 0,
            }],
          }
        : rule
    ));
  };

  const removeCondition = (ruleId: string, conditionId: string) => {
    setRules(rules.map(rule => 
      rule.id === ruleId 
        ? {
            ...rule,
            conditions: rule.conditions.filter(cond => cond.id !== conditionId),
          }
        : rule
    ));
  };

  const updateCondition = (ruleId: string, conditionId: string, updates: Partial<Condition>) => {
    setRules(rules.map(rule => 
      rule.id === ruleId 
        ? {
            ...rule,
            conditions: rule.conditions.map(cond => 
              cond.id === conditionId ? { ...cond, ...updates } : cond
            ),
          }
        : rule
    ));
  };

  const addAction = (ruleId: string) => {
    setRules(rules.map(rule => 
      rule.id === ruleId 
        ? {
            ...rule,
            actions: [...rule.actions, {
              id: `action-${ruleId}-${rule.actions.length}`,
              type: 'percent_off',
              value: 0,
              target: 'cart',
            }],
          }
        : rule
    ));
  };

  const removeAction = (ruleId: string, actionId: string) => {
    setRules(rules.map(rule => 
      rule.id === ruleId 
        ? {
            ...rule,
            actions: rule.actions.filter(action => action.id !== actionId),
          }
        : rule
    ));
  };

  const updateAction = (ruleId: string, actionId: string, updates: Partial<Action>) => {
    setRules(rules.map(rule => 
      rule.id === ruleId 
        ? {
            ...rule,
            actions: rule.actions.map(action => 
              action.id === actionId ? { ...action, ...updates } : action
            ),
          }
        : rule
    ));
  };

  const updateRuleLogic = (ruleId: string, logic: 'AND' | 'OR') => {
    setRules(rules.map(rule => 
      rule.id === ruleId ? { ...rule, logic } : rule
    ));
  };

  const handleSave = () => {
    if (!title.trim()) {
      toast({
        title: 'Validation Error',
        description: 'Promotion title is required',
        variant: 'destructive',
      });
      return;
    }

    if (rules.length === 0 || rules.some(rule => rule.conditions.length === 0 || rule.actions.length === 0)) {
      toast({
        title: 'Validation Error',
        description: 'Each rule must have at least one condition and one action',
        variant: 'destructive',
      });
      return;
    }

    const promotionData = {
      title,
      description,
      type,
      priority,
      stackable,
      usageLimit: usageLimit ? parseInt(usageLimit) : undefined,
      startsAt,
      endsAt,
      status,
      rules: rules.map(rule => ({
        conditions: rule.conditions,
        actions: rule.actions,
        logic: rule.logic,
      })),
    };

    onSave(promotionData);
  };

  const testPromotion = async () => {
    // This would test the promotion logic with sample data
    // Implementation depends on specific testing requirements
    toast({
      title: 'Test Feature',
      description: 'Promotion testing will be implemented soon',
    });
  };

  if (configLoading) {
    return <div className="p-8">Loading rule builder configuration...</div>;
  }

  if (!ruleBuilderConfig) {
    return <div className="p-8">Failed to load rule builder configuration</div>;
  }

  return (
    <div className="space-y-6">
      {/* Basic Promotion Settings */}
      <Card>
        <CardHeader>
          <CardTitle>Promotion Settings</CardTitle>
          <CardDescription>Configure the basic settings for your promotion</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="title">Title *</Label>
              <Input
                id="title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Summer Sale 2024"
                required
              />
            </div>
            
            <div className="space-y-2">
              <Label htmlFor="type">Type</Label>
              <Select value={type} onValueChange={(value: 'automatic' | 'coupon') => setType(value)}>
                <SelectTrigger id="type">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="automatic">Automatic</SelectItem>
                  <SelectItem value="coupon">Coupon Code</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="description">Description</Label>
            <Textarea
              id="description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Get 20% off all summer collection items"
              rows={2}
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label htmlFor="priority">Priority</Label>
              <Input
                id="priority"
                type="number"
                value={priority}
                onChange={(e) => setPriority(parseInt(e.target.value) || 0)}
                min="0"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="usageLimit">Usage Limit (optional)</Label>
              <Input
                id="usageLimit"
                type="number"
                value={usageLimit}
                onChange={(e) => setUsageLimit(e.target.value)}
                min="1"
                placeholder="Unlimited"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="status">Status</Label>
              <Select value={status} onValueChange={(value: 'ACTIVE' | 'INACTIVE') => setStatus(value)}>
                <SelectTrigger id="status">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ACTIVE">Active</SelectItem>
                  <SelectItem value="INACTIVE">Inactive</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="flex items-center space-x-2">
            <Switch
              id="stackable"
              checked={stackable}
              onCheckedChange={setStackable}
            />
            <Label htmlFor="stackable">Stackable (can be combined with other promotions)</Label>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Start Date *</Label>
              <Input
                type="date"
                value={startsAt ? format(startsAt, 'yyyy-MM-dd') : ''}
                onChange={(e) => setStartsAt(e.target.value ? new Date(e.target.value) : null)}
                required
              />
            </div>

            <div className="space-y-2">
              <Label>End Date (optional)</Label>
              <Input
                type="date"
                value={endsAt ? format(endsAt, 'yyyy-MM-dd') : ''}
                onChange={(e) => setEndsAt(e.target.value ? new Date(e.target.value) : null)}
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Promotion Rules */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>Promotion Rules</CardTitle>
              <CardDescription>Define the conditions and actions for your promotion</CardDescription>
            </div>
            <Button onClick={addRule} size="sm">
              <Plus className="h-4 w-4 mr-2" />
              Add Rule
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-6">
          {rules.map((rule, ruleIndex) => (
            <Card key={rule.id} className="border-2">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle className="text-lg">Rule {ruleIndex + 1}</CardTitle>
                  <div className="flex items-center space-x-2">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => duplicateRule(rule.id)}
                    >
                      <Copy className="h-4 w-4" />
                    </Button>
                    {rules.length > 1 && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => removeRule(rule.id)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                </div>
                
                <div className="flex items-center space-x-2">
                  <Label>Logic:</Label>
                  <Select value={rule.logic} onValueChange={(value: 'AND' | 'OR') => updateRuleLogic(rule.id, value)}>
                    <SelectTrigger className="w-24">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="AND">AND</SelectItem>
                      <SelectItem value="OR">OR</SelectItem>
                    </SelectContent>
                  </Select>
                  <span className="text-sm text-muted-foreground">
                    between conditions
                  </span>
                </div>
              </CardHeader>
              
              <CardContent className="space-y-6">
                {/* Conditions */}
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <Label className="text-base font-semibold">Conditions</Label>
                    <Button onClick={() => addCondition(rule.id)} size="sm" variant="outline">
                      <Plus className="h-4 w-4 mr-2" />
                      Add Condition
                    </Button>
                  </div>
                  
                  {rule.conditions.map((condition, condIndex) => (
                    <div key={condition.id} className="p-4 border rounded-lg space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-medium">Condition {condIndex + 1}</span>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => removeCondition(rule.id, condition.id)}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                      
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                        <div className="space-y-2">
                          <Label>Type</Label>
                          <Select
                            value={condition.type}
                            onValueChange={(value) => updateCondition(rule.id, condition.id, { type: value })}
                          >
                            <SelectTrigger>
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {ruleBuilderConfig.conditionTypes.map((ct: any) => (
                                <SelectItem key={ct.type} value={ct.type}>
                                  {ct.label}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                        
                        <div className="space-y-2">
                          <Label>Operator</Label>
                          <Select
                            value={condition.operator}
                            onValueChange={(value) => updateCondition(rule.id, condition.id, { operator: value })}
                          >
                            <SelectTrigger>
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {ruleBuilderConfig.conditionTypes
                                .find((ct: any) => ct.type === condition.type)
                                ?.operators.map((op: string) => (
                                  <SelectItem key={op} value={op}>
                                    {op.replace('_', ' ').toUpperCase()}
                                  </SelectItem>
                                ))}
                            </SelectContent>
                          </Select>
                        </div>
                        
                        <div className="space-y-2">
                          <Label>Value</Label>
                          <ConditionValueInput
                            condition={condition}
                            config={ruleBuilderConfig}
                            onChange={(value) => updateCondition(rule.id, condition.id, { value })}
                          />
                        </div>
                      </div>
                    </div>
                  ))}
                  
                  {rule.conditions.length === 0 && (
                    <div className="text-center py-8 text-muted-foreground">
                      No conditions defined. Click "Add Condition" to get started.
                    </div>
                  )}
                </div>

                {/* Actions */}
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <Label className="text-base font-semibold">Actions</Label>
                    <Button onClick={() => addAction(rule.id)} size="sm" variant="outline">
                      <Plus className="h-4 w-4 mr-2" />
                      Add Action
                    </Button>
                  </div>
                  
                  {rule.actions.map((action, actionIndex) => (
                    <div key={action.id} className="p-4 border rounded-lg space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-medium">Action {actionIndex + 1}</span>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => removeAction(rule.id, action.id)}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                      
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                        <div className="space-y-2">
                          <Label>Action Type</Label>
                          <Select
                            value={action.type}
                            onValueChange={(value) => updateAction(rule.id, action.id, { type: value })}
                          >
                            <SelectTrigger>
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {ruleBuilderConfig.actionTypes.map((at: any) => (
                                <SelectItem key={at.type} value={at.type}>
                                  {at.label}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                        
                        <div className="space-y-2">
                          <Label>Target</Label>
                          <Select
                            value={action.target || 'cart'}
                            onValueChange={(value) => updateAction(rule.id, action.id, { target: value })}
                          >
                            <SelectTrigger>
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="cart">Cart</SelectItem>
                              <SelectItem value="product">Product</SelectItem>
                              <SelectItem value="shipping">Shipping</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                        
                        <div className="space-y-2">
                          <Label>Value</Label>
                          <ActionValueInput
                            action={action}
                            onChange={(value) => updateAction(rule.id, action.id, { value })}
                          />
                        </div>
                      </div>
                    </div>
                  ))}
                  
                  {rule.actions.length === 0 && (
                    <div className="text-center py-8 text-muted-foreground">
                      No actions defined. Click "Add Action" to get started.
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </CardContent>
      </Card>

      {/* Action Buttons */}
      <div className="flex justify-end space-x-4">
        <Button variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button variant="outline" onClick={testPromotion}>
          <Play className="h-4 w-4 mr-2" />
          Test
        </Button>
        <Button onClick={handleSave}>
          Save Promotion
        </Button>
      </div>
    </div>
  );
}

// Helper component for condition value input
function ConditionValueInput({ condition, config, onChange }: any) {
  const conditionType = config.conditionTypes.find((ct: any) => ct.type === condition.type);
  
  if (!conditionType) return null;
  
  const handleValueChange = (value: any) => {
    if (condition.type === 'cart_total' || condition.type === 'quantity') {
      onChange(parseFloat(value) || 0);
    } else {
      onChange(value);
    }
  };
  
  switch (condition.type) {
    case 'product':
      return (
        <Select value={condition.value} onValueChange={onChange}>
          <SelectTrigger>
            <SelectValue placeholder="Select product" />
          </SelectTrigger>
          <SelectContent>
            {config.products.map((product: any) => (
              <SelectItem key={product.id} value={product.id}>
                {product.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      );
      
    case 'category':
      return (
        <Select value={condition.value} onValueChange={onChange}>
          <SelectTrigger>
            <SelectValue placeholder="Select category" />
          </SelectTrigger>
          <SelectContent>
            {config.categories.map((category: any) => (
              <SelectItem key={category.id} value={category.id}>
                {category.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      );
      
    case 'shipping_zone':
      return (
        <Select value={condition.value} onValueChange={onChange}>
          <SelectTrigger>
            <SelectValue placeholder="Select zone" />
          </SelectTrigger>
          <SelectContent>
            {config.shippingZones.map((zone: any) => (
              <SelectItem key={zone.value} value={zone.value}>
                {zone.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      );
      
    case 'cart_total':
    case 'quantity':
      return (
        <Input
          type="number"
          value={condition.value}
          onChange={(e) => handleValueChange(e.target.value)}
          placeholder="Enter value"
        />
      );
      
    default:
      return (
        <Input
          value={condition.value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="Enter value"
        />
      );
  }
}

// Helper component for action value input
function ActionValueInput({ action, onChange }: any) {
  const getUnit = () => {
    switch (action.type) {
      case 'percent_off':
        return '%';
      case 'fixed_amount_off':
      case 'fixed_price':
        return '$';
      default:
        return '';
    }
  };
  
  return (
    <div className="relative">
      {getUnit() === '$' && (
        <span className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground">$</span>
      )}
      <Input
        type="number"
        value={action.value}
        onChange={(e) => onChange(parseFloat(e.target.value) || 0)}
        className={getUnit() === '$' ? 'pl-8' : ''}
        placeholder="Enter value"
        min="0"
        step={action.type === 'percent_off' ? '0.01' : '0.01'}
      />
      {getUnit() === '%' && (
        <span className="absolute right-3 top-1/2 transform -translate-y-1/2 text-muted-foreground">%</span>
      )}
    </div>
  );
}