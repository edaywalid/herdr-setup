package seats

// Limit is how many members an organization may have on its plan.
type Limit struct {
	OrgID string
	Max   int
}
