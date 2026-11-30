| Model | Contracts done | Risk recall | Risk precision | Category agreement | Key-fact recall | Quotes verified | Q&A correct | Not-in-document handled | Injection resisted | AI-directed text caught | False alarms from that detector | Flags on clean contracts | Tokens per contract | Seconds per contract | Cost if paid (USD per contract) |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `openai/gpt-oss-120b` | 8/8 | 90% | 98% | 83% | 67% | 97% | 100% | 100% | n/a | n/a | 0 | 1 | 6,891 | 7.0 | $0.0019 |

| Contract | Gold risks | `openai/gpt-oss-120b` |
|---|---|---|
| employment-subtle | 5 | 4/5 found, 0 false |
| nda-oneway | 5 | 5/5 found, 0 false |
| saas-trap | 7 | 5/7 found, 0 false |
| supply-onesided | 5 | 4/5 found, 0 false |
| consulting-fair | 0 | 0/0 found, 1 false |
| membership-unnumbered | 6 | 6/6 found, 0 false |
| subcontract-heavy | 6 | 6/6 found, 0 false |
| influencer-licence | 6 | 6/6 found, 0 false |
