import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useRouter } from 'next/navigation';
import { TaskGroup } from '@/lib/permissions';

interface TaskCardProps {
    taskGroup: TaskGroup;
}

export function TaskCard({ taskGroup }: TaskCardProps) {
    const router = useRouter();
    const Icon = taskGroup.icon;

    return (
        <Card className="hover:shadow-lg transition-shadow">
            <CardHeader>
                <CardTitle className="flex items-center gap-2">
                    <Icon className="h-5 w-5 text-blue-600" />
                    <span className="capitalize">{taskGroup.resource}</span>
                </CardTitle>
                <CardDescription>{taskGroup.description}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
                <div className="flex items-center justify-between">
                    <span className="text-sm text-gray-600">Available Actions:</span>
                    <Badge variant="secondary">{taskGroup.actions.length}</Badge>
                </div>

                <div className="flex flex-wrap gap-2">
                    {taskGroup.actions.map((action) => (
                        <Button
                            key={action.action}
                            variant={action.variant}
                            size="sm"
                            onClick={() => router.push(taskGroup.route)}
                            title={action.description}
                        >
                            {action.label}
                        </Button>
                    ))}
                </div>

                <Button
                    className="w-full mt-2"
                    variant="outline"
                    onClick={() => router.push(taskGroup.route)}
                >
                    Go to {taskGroup.resource}
                </Button>
            </CardContent>
        </Card>
    );
}
