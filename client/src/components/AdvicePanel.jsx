export default function AdvicePanel({ advice }) {
    if (!advice || !advice.tips || advice.tips.length === 0) {
        return (
            <div className="advice-panel">
                <div className="glass-card advice-card">
                    <div className="advice-icon-wrapper clothing">✅</div>
                    <div className="advice-content">
                        <div className="advice-title">All Clear!</div>
                        <div className="advice-message">Conditions are pleasant — enjoy your day!</div>
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div className="advice-panel" id="advice-panel">
            {advice.tips.map((tip, index) => (
                <div className="glass-card advice-card" key={`${tip.category}-${index}`}>
                    <div className={`advice-icon-wrapper ${tip.category}`}>
                        {tip.icon}
                    </div>
                    <div className="advice-content">
                        <div className="advice-title">{tip.title}</div>
                        <div className="advice-message">{tip.message}</div>
                    </div>
                </div>
            ))}
        </div>
    );
}
