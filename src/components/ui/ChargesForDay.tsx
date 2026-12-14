import Card from "../ui/Card";

export default function ChargesForDay({ charges }: { charges: any[] }) {
    return (
        <Card>
            <div className="text-sm font-semibold text-gray-700 mb-2">Charges</div>
            {charges.length === 0 ? (
                <div className="text-sm text-gray-500">No charges recorded.</div>
            ) : (
                charges.map((c) => (
                    <div key={c.id} className="flex justify-between text-sm border-b py-1">
                        <span>{c.catalog?.name}</span>
                        <span className="font-medium">{c.amount}</span>
                    </div>
                ))
            )}
        </Card>
    );
}
