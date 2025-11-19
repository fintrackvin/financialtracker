/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
*/
import React, { useState, useEffect } from 'react';
import { AppState, FixedExpense, UnplannedExpense, IncomeSettings } from './types';
import { Sidebar } from './components/Sidebar';
import { Dashboard } from './components/Dashboard';
import { ExpensesPage } from './components/ExpensesPage';
import { ForecastPage } from './components/ForecastPage';
import { Login } from './components/Login';
import { auth, db } from './services/firebase';
import { onAuthStateChanged, signOut, User } from 'firebase/auth';
import { doc, getDoc, setDoc } from 'firebase/firestore';

const INITIAL_STATE: AppState = {
    income: {
        semiMonthlyAmount: 0,
        payoutDay1: 15,
        payoutDay2: 30
    },
    fixedExpenses: [],
    unplannedExpenses: [],
    paidStatus: {}
};

const App: React.FC = () => {
    const [user, setUser] = useState<User | null>(null);
    const [loading, setLoading] = useState(true);
    const [state, setState] = useState<AppState>(INITIAL_STATE);
    const [activeView, setActiveView] = useState<'dashboard' | 'expenses' | 'forecast'>('dashboard');
    const [dataLoaded, setDataLoaded] = useState(false);
    const [saveStatus, setSaveStatus] = useState<'saved' | 'saving' | 'error'>('saved');

    // Auth Listener
    useEffect(() => {
        const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
            setUser(currentUser);
            setLoading(true);

            if (currentUser) {
                try {
                    const docRef = doc(db, 'users', currentUser.uid);
                    const docSnap = await getDoc(docRef);

                    if (docSnap.exists()) {
                        const data = docSnap.data() as AppState;
                         // Migration logic if needed (handle old data structures)
                        if ((data.income as any).monthlyAmount) {
                            data.income.semiMonthlyAmount = (data.income as any).monthlyAmount / 2;
                            delete (data.income as any).monthlyAmount;
                        }
                        setState({ ...INITIAL_STATE, ...data });
                    } else {
                        // New user, save initial state
                        await setDoc(docRef, INITIAL_STATE);
                        setState(INITIAL_STATE);
                    }
                } catch (error) {
                    console.error("Error fetching data:", error);
                } finally {
                    setDataLoaded(true);
                    setLoading(false);
                }
            } else {
                setState(INITIAL_STATE);
                setDataLoaded(false);
                setLoading(false);
            }
        });

        return () => unsubscribe();
    }, []);

    // Save Data Listener
    useEffect(() => {
        if (!user || !dataLoaded) return;

        const saveData = async () => {
            setSaveStatus('saving');
            try {
                await setDoc(doc(db, 'users', user.uid), state);
                setSaveStatus('saved');
            } catch (error) {
                console.error("Error saving data:", error);
                setSaveStatus('error');
            }
        };

        // Debounce save
        const timeoutId = setTimeout(saveData, 1000);
        return () => clearTimeout(timeoutId);
    }, [state, user, dataLoaded]);


    // --- Action Handlers ---

    const addFixedExpense = (expense: Omit<FixedExpense, 'id'>) => {
        const newExpense = { ...expense, id: crypto.randomUUID() };
        setState(prev => ({ ...prev, fixedExpenses: [...prev.fixedExpenses, newExpense] }));
    };

    const updateFixedExpense = (expense: FixedExpense) => {
        setState(prev => ({
            ...prev,
            fixedExpenses: prev.fixedExpenses.map(e => e.id === expense.id ? expense : e)
        }));
    };

    const deleteFixedExpense = (id: string) => {
        setState(prev => ({
            ...prev,
            fixedExpenses: prev.fixedExpenses.filter(e => e.id !== id)
        }));
    };

    const togglePaid = (id: string, monthKey: string) => {
        setState(prev => {
            const key = `${id}_${monthKey}`;
            return {
                ...prev,
                paidStatus: {
                    ...prev.paidStatus,
                    [key]: !prev.paidStatus[key]
                }
            };
        });
    };

    const addUnplanned = (expense: Omit<UnplannedExpense, 'id'>) => {
        const newExpense = { ...expense, id: crypto.randomUUID() };
        setState(prev => ({ ...prev, unplannedExpenses: [newExpense, ...prev.unplannedExpenses] }));
    };

    const updateUnplanned = (expense: UnplannedExpense) => {
        setState(prev => ({
            ...prev,
            unplannedExpenses: prev.unplannedExpenses.map(e => e.id === expense.id ? expense : e)
        }));
    };

    const deleteUnplanned = (id: string) => {
        setState(prev => ({
            ...prev,
            unplannedExpenses: prev.unplannedExpenses.filter(e => e.id !== id)
        }));
    };

    const updateIncome = (income: IncomeSettings) => {
        setState(prev => ({ ...prev, income }));
    };

    const handleLogout = async () => {
        await signOut(auth);
    };

    if (loading) {
        return (
            <div className="h-screen w-full bg-[#09090b] flex items-center justify-center">
                <div className="flex flex-col items-center space-y-4">
                    <div className="w-8 h-8 border-2 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
                    <div className="text-zinc-500 text-sm animate-pulse">Loading FinTracker...</div>
                </div>
            </div>
        );
    }

    if (!user) {
        return <Login />;
    }

    return (
        <div className="flex h-screen w-full bg-[#09090b] overflow-hidden">
            <Sidebar 
                activeView={activeView} 
                onChangeView={setActiveView} 
                user={user}
                onLogout={handleLogout}
            />
            
            <main className="flex-1 overflow-y-auto h-full bg-dot-grid relative">
                {/* Save Status Indicator */}
                <div className="absolute top-4 right-4 z-50 pointer-events-none">
                    {saveStatus === 'saving' && (
                        <span className="text-[10px] text-zinc-500 bg-zinc-900/50 border border-zinc-800 px-2 py-1 rounded-full flex items-center gap-2">
                            <div className="w-1.5 h-1.5 bg-blue-500 rounded-full animate-pulse"></div>
                            Syncing...
                        </span>
                    )}
                    {saveStatus === 'error' && (
                        <span className="text-[10px] text-red-400 bg-red-900/20 border border-red-800 px-2 py-1 rounded-full">
                            Sync Error
                        </span>
                    )}
                </div>

                <div className="max-w-5xl mx-auto p-6 md:p-12 min-h-full">
                    {activeView === 'dashboard' && (
                        <Dashboard 
                            state={state} 
                            onAddUnplanned={addUnplanned}
                            onUpdateUnplanned={updateUnplanned}
                            onDeleteUnplanned={deleteUnplanned}
                        />
                    )}
                    {activeView === 'expenses' && (
                        <ExpensesPage 
                            state={state}
                            onAdd={addFixedExpense}
                            onUpdate={updateFixedExpense}
                            onDelete={deleteFixedExpense}
                            onTogglePaid={togglePaid}
                        />
                    )}
                    {activeView === 'forecast' && (
                        <ForecastPage 
                            state={state}
                            onUpdateIncome={updateIncome}
                        />
                    )}
                </div>
            </main>
        </div>
    );
};

export default App;
